import { useState, type FormEvent } from "react";
import ChatInputs from "./components/ChatInputs";
import GenerateInput from "./components/GenerateInput";
import ResponseView from "./components/ResponseView";
import { useModels } from "./hooks/useModels";
import { useOllamaRun } from "./hooks/useOllamaRun";
import { parseJson, parseJsonArray } from "./lib/json";
import type { ChatRequest, Mode } from "./types";

export default function App() {
  const { models, model, setModel, error: modelsError } = useModels();
  const { run, send, stop } = useOllamaRun();
  const [mode, setMode] = useState<Mode>("generate");
  const [prompt, setPrompt] = useState("");
  const [jsonMode, setJsonMode] = useState(false);
  const [messages, setMessages] = useState("");
  const [tools, setTools] = useState("");
  const [formError, setFormError] = useState("");

  const running = run?.running ?? false;

  /** Checks the inputs and builds the request. Returns null if there is nothing to send. */
  function buildRequest(): ChatRequest | null {
    if (mode === "chat") {
      const parsedMessages = parseJsonArray(messages, "Messages")!;
      const parsedTools = parseJsonArray(tools, "Tools", { optional: true });
      setMessages(parsedMessages.pretty);
      if (parsedTools) setTools(parsedTools.pretty);
      return { mode, model, messages: parsedMessages.value, tools: parsedTools?.value ?? null };
    }

    const text = prompt.trim();
    if (!text) return null;
    if (!jsonMode) return { mode, model, prompt: text, isJson: false };

    const result = parseJson(text);
    if (!result.ok) throw new Error(`invalid JSON. ${result.message}`);
    setPrompt(result.pretty);
    return { mode, model, prompt: result.pretty, isJson: true };
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    try {
      const request = buildRequest();
      if (!request) return;
      setFormError("");
      void send(request);
    } catch (err) {
      setFormError(`Can't send: ${(err as Error).message}`);
    }
  }

  return (
    <>
      <h1>Ollama Chat</h1>

      <form onSubmit={handleSubmit}>
        <label htmlFor="model">Model</label>
        <select id="model" required value={model} onChange={(e) => setModel(e.target.value)}>
          {models.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>

        <div className="mode" role="radiogroup" aria-label="Endpoint">
          {(["generate", "chat"] as const).map((value) => (
            <label key={value}>
              <input
                type="radio"
                name="mode"
                checked={mode === value}
                onChange={() => {
                  setMode(value);
                  setFormError("");
                }}
              />{" "}
              {value === "generate" ? "Generate" : "Chat"}
            </label>
          ))}
        </div>

        {mode === "generate" ? (
          <GenerateInput
            prompt={prompt}
            jsonMode={jsonMode}
            onPromptChange={setPrompt}
            onJsonModeChange={setJsonMode}
          />
        ) : (
          <ChatInputs
            messages={messages}
            tools={tools}
            onMessagesChange={setMessages}
            onToolsChange={setTools}
          />
        )}

        <button type="submit" disabled={!model || running}>
          Send
        </button>{" "}
        {running && (
          <button type="button" onClick={stop}>
            Stop
          </button>
        )}
      </form>

      <ResponseView run={run} error={formError || modelsError} />
    </>
  );
}
