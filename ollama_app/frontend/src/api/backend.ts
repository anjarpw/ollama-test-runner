// Calls to the FastAPI server in ../intro.py. The paths are relative:
// the Vite dev server proxies them to it (see vite.config.ts).
import type { ChatExtras, ChatResponse, GenerateEvent } from "../types";

const UNREACHABLE = "Can't reach the server. Is the Python backend running?";

async function request(path: string, signal: AbortSignal, body?: object): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(path, {
      method: body ? "POST" : "GET",
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (err) {
    if (signal.aborted) throw err;
    throw new Error(UNREACHABLE);
  }
  if (!res.ok) {
    // the server puts its message in "detail"
    const data = await res.json().catch(() => null);
    const detail = data?.detail;
    if (typeof detail === "string") throw new Error(detail);
    throw new Error(`Request failed (${res.status})`);
  }
  return res;
}

export async function listModels(signal: AbortSignal): Promise<{ models: string[]; default: string }> {
  const res = await request("/models", signal);
  return res.json();
}

/** Forwards messages and tools to Ollama's chat API. Not streamed. */
export async function chat(
  model: string,
  messages: object[],
  tools: object[] | null,
  signal: AbortSignal,
  extras?: ChatExtras,
): Promise<ChatResponse> {
  const res = await request("/chat", signal, { ...extras, model, messages, tools });
  return res.json();
}

/** Streams /generate, yielding one event per line until the summary. */
export async function* generate(
  model: string,
  prompt: string,
  isJson: boolean,
  signal: AbortSignal,
): AsyncGenerator<GenerateEvent> {
  const res = await request("/generate", signal, {
    model,
    prompt,
    content_type: isJson ? "json" : "text",
  });
  const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  while (true) {
    const chunk = await reader.read();
    if (chunk.done) break;
    // a chunk can hold several lines or only part of one
    const lines = (buffer + chunk.value).split("\n");
    buffer = lines.pop()!;
    for (const line of lines) {
      if (!line) continue;
      const event: GenerateEvent = JSON.parse(line);
      if (event.type === "error") throw new Error(event.message);
      yield event;
      if (event.type === "summary") return;
    }
  }
  throw new Error("The answer was cut off.");
}
