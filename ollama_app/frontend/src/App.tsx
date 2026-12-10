import { useState } from "react";
import ChatMode from "./components/ChatMode";
import GenerateMode from "./components/GenerateMode";
import ResponseView from "./components/ResponseView";
import { useModels } from "./hooks/useModels";
import { useOllamaRun } from "./hooks/useOllamaRun";
import { useSaved } from "./lib/storage";
import type { Mode } from "./types";

export default function App() {
  const { models, model, setModel, error: modelsError } = useModels();
  const { run, send, stop } = useOllamaRun();
  const [mode, setMode] = useSaved<Mode>("mode", "generate");
  const [formError, setFormError] = useState("");

  const modeProps = {
    model,
    running: run?.running ?? false,
    onSend: send,
    onStop: stop,
    onError: setFormError,
  };

  return (
    <>
      <h1>Ollama Chat</h1>

      <label htmlFor="model">Model</label>
      <select id="model" value={model} onChange={(e) => setModel(e.target.value)}>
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

      {/* both stay mounted, so switching modes keeps what was typed */}
      <GenerateMode {...modeProps} hidden={mode !== "generate"} />
      <ChatMode
        {...modeProps}
        hidden={mode !== "chat"}
        models={models}
        onModelChange={setModel}
      />

      <ResponseView run={run} error={formError || modelsError} />
    </>
  );
}
