import json
import time
from pathlib import Path
from typing import Literal

import requests
from fastapi import FastAPI, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field, model_validator
from starlette.background import BackgroundTask

OLLAMA_URL = "http://localhost:11434/api/generate"
OLLAMA_CHAT_URL = "http://localhost:11434/api/chat"
OLLAMA_TAGS_URL ="http://localhost:11434/api/tags"
# OLLAMA_MODEL = "gemma3:270m"
OLLAMA_MODEL = "qwen3.5:2b"

app = FastAPI()


class ChatRequest(BaseModel):
    prompt: str = Field(..., min_length=1, description="User prompt for AI model")
    model: str = Field(OLLAMA_MODEL, min_length=1, description="Installed Ollama model")
    content_type: Literal["text", "json"] = Field("text", description="What the prompt contains")
    think: bool | str = Field(False, description="Whether, or how hard, the model thinks")
    options: dict | None = Field(None, description="Model options such as temperature")

    @model_validator(mode="after")
    def check_json(self):
        if self.content_type == "json":
            try:
                json.loads(self.prompt)
            except ValueError as e:
                raise ValueError(f"prompt is not valid JSON: {e}")
        return self


@app.get("/models")
def list_models():
    try:
        response = requests.get(OLLAMA_TAGS_URL, timeout=(5, 10))
        response.raise_for_status()
        names = sorted(m["name"] for m in response.json()["models"])
    except requests.ConnectionError:
        raise HTTPException(503, "Can't connect to Ollama. Is `ollama serve` running?")
    except (requests.RequestException, ValueError, KeyError):
        raise HTTPException(502, "Couldn't get the model list from Ollama.")
    return {"models": names, "default": OLLAMA_MODEL}


class ToolChatRequest(BaseModel):
    messages: list[dict] = Field(..., min_length=1, description="Ollama chat messages (role, content, ...)")
    tools: list[dict] | None = Field(None, description="Ollama tool definitions (optional)")
    model: str = Field(OLLAMA_MODEL, min_length=1, description="Installed Ollama model")
    options: dict | None = Field(None, description="Model options such as temperature")
    format: str | dict | None = Field(None, description='"json" or a JSON schema for the reply')
    think: bool | str | None = Field(None, description="Whether, or how hard, the model thinks")
    keep_alive: str | int | float | None = Field(None, description="How long the model stays loaded")


@app.post("/chat")
def chat(request: ToolChatRequest):
    # Forwards messages and tools to Ollama's /api/chat and returns its JSON reply as-is
    payload = {"model": request.model, "messages": request.messages, "stream": False}
    if request.tools:
        payload["tools"] = request.tools
    payload.update(request.model_dump(include={"options", "format", "think", "keep_alive"}, exclude_none=True))
    try:
        response = requests.post(OLLAMA_CHAT_URL, json=payload, timeout=(5, 120))
        response.raise_for_status()
        return response.json()
    except requests.ConnectionError:
        raise HTTPException(503, "Can't connect to Ollama. Is `ollama serve` running?")
    except requests.Timeout:
        raise HTTPException(504, "Ollama took too long to respond.")
    except requests.HTTPError as e:
        raise HTTPException(502, f"Ollama HTTP {e.response.status_code}: {e.response.text[:500]}")
    except ValueError:
        raise HTTPException(502, "Ollama returned an invalid response.")


@app.post("/generate")
def generate(request: ChatRequest):
    # One JSON event per line: "text" pieces, then a "summary" (or an "error")
    prompt = request.prompt
    if request.content_type == "json":
        # Tell the model what kind of content it is getting
        prompt = f"The input below is JSON (content type: application/json).\n\n```json\n{prompt}\n```"
    events = handle_chat(prompt, request.model, request.think, request.options)
    return StreamingResponse(
        (json.dumps(event) + "\n" for event in events),
        media_type="application/x-ndjson",
        # Also runs when the client disconnects (Stop button): closing the generator
        # closes the connection to Ollama, which makes it stop generating
        background=BackgroundTask(events.close),
    )


def handle_chat(
    prompt: str,
    model: str = OLLAMA_MODEL,
    think: bool | str = False,  # off by default: thinking models can reason for minutes before answering
    options: dict | None = None,
):
    # Connect before streaming starts, so failures can still set an HTTP status
    start = time.perf_counter()
    try:
        response = requests.post(
            OLLAMA_URL,
            json={
                "model": model,
                "prompt": prompt,
                "stream": True,
                "think": think,
                "options": {"temperature": 0, **(options or {})},  # the caller's values win
            },
            stream=True,
            timeout=(5, 120),  # (connect, read between chunks) in seconds
        )
        response.raise_for_status()
    except requests.ConnectionError:
        raise HTTPException(503, "Can't connect to Ollama. Is `ollama serve` running?")
    except requests.Timeout:
        raise HTTPException(504, "Ollama took too long to respond.")
    except requests.HTTPError as e:
        raise HTTPException(502, f"Ollama HTTP {e.response.status_code}: {e.response.text[:500]}")
    return stream_answer(response, start)


def stream_answer(response: requests.Response, start: float):
    # Ollama sends one JSON object per line; the last one has "done": true
    # The status is already sent by now, so failures are reported as "error" events
    try:
        with response:
            for line in response.iter_lines(chunk_size=None):
                if not line:
                    continue
                data = json.loads(line)
                if "error" in data:
                    yield {"type": "error", "message": f"Ollama error: {data['error']}"}
                    return
                text = data.get("response", "")
                if text:
                    print(text, end="", flush=True)
                    yield {"type": "text", "text": text}
                if data.get("done"):
                    summary = build_summary(data, time.perf_counter() - start)
                    print_summary(summary)
                    yield {"type": "summary", **summary}
                    return
    except (requests.RequestException, ValueError):
        yield {"type": "error", "message": "Lost the connection to Ollama mid-answer."}
        return
    yield {"type": "error", "message": "Ollama stream ended before the answer was complete."}


def build_summary(data: dict, elapsed: float):
    # Ollama reports durations in nanoseconds
    prompt_tokens = data.get("prompt_eval_count", 0)
    output_tokens = data.get("eval_count", 0)
    eval_s = data.get("eval_duration", 0) / 1e9
    return {
        "wall_s": elapsed,
        "total_s": data.get("total_duration", 0) / 1e9,
        "load_s": data.get("load_duration", 0) / 1e9,
        "prompt_tokens": prompt_tokens,
        "output_tokens": output_tokens,
        "total_tokens": prompt_tokens + output_tokens,
        "tokens_per_s": output_tokens / eval_s if eval_s else None,
    }


def print_summary(summary: dict):
    print()  # end the line of streamed text
    print()
    print("--- usage ---")
    print(f"Wall time:      {summary['wall_s']:.2f}s")
    print(f"Ollama total:   {summary['total_s']:.2f}s")
    print(f"Load time:      {summary['load_s']:.2f}s")
    print(f"Prompt tokens:  {summary['prompt_tokens']}")
    print(f"Output tokens:  {summary['output_tokens']}")
    print(f"Total tokens:   {summary['total_tokens']}")
    if summary["tokens_per_s"]:
        print(f"Speed:          {summary['tokens_per_s']:.1f} tokens/s")


if __name__ == "__main__":
    import uvicorn

    # reload=True requires an import string rather than the app object
    uvicorn.run(
        "intro:app",
        host="127.0.0.1",
        port=8000,
        reload=True,
        app_dir=str(Path(__file__).parent),
    )
