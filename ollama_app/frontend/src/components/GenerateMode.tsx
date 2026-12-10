import { useRef, useState } from "react";
import { parseJson } from "../lib/json";
import type { ChatRequest } from "../types";
import ModeForm, { type ModeProps } from "./ModeForm";

const tidy = (text: string) => {
  const parsed = parseJson(text.trim());
  return parsed.ok ? parsed.pretty : text;
};

/** One prompt, as plain text or JSON, sent to /generate. */
export default function GenerateMode(props: ModeProps) {
  const [prompt, setPrompt] = useState("");
  const [jsonMode, setJsonMode] = useState(false);
  const pasted = useRef(false);
  const result = jsonMode && prompt.trim() ? parseJson(prompt.trim()) : null;

  function buildRequest(): ChatRequest | null {
    const { model } = props;
    const text = prompt.trim();
    if (!text) return null;
    if (!jsonMode) return { mode: "generate", model, prompt: text, isJson: false };

    const parsed = parseJson(text);
    if (!parsed.ok) throw new Error(`invalid JSON. ${parsed.message}`);
    setPrompt(parsed.pretty);
    return { mode: "generate", model, prompt: parsed.pretty, isJson: true };
  }

  return (
    <ModeForm {...props} buildRequest={buildRequest}>
      <label className="switch">
        <input
          type="checkbox"
          role="switch"
          checked={jsonMode}
          onChange={(e) => {
            setJsonMode(e.target.checked);
            if (e.target.checked) setPrompt(tidy(prompt));
          }}
        />
        <span>Paste JSON</span>
      </label>
      <textarea
        className={jsonMode ? "json" : undefined}
        aria-label="Prompt"
        rows={4}
        required
        placeholder={jsonMode ? 'Paste JSON here, e.g. {"name": "Ada"}' : "Ask something..."}
        value={prompt}
        onPaste={() => (pasted.current = true)}
        onChange={(e) => {
          // after a paste lands, tidy it up straight away
          const text = e.target.value;
          setPrompt(jsonMode && pasted.current ? tidy(text) : text);
          pasted.current = false;
        }}
        onBlur={() => jsonMode && setPrompt(tidy(prompt))}
      />
      {jsonMode && (
        <div id="json-status" className={result ? (result.ok ? "ok" : "bad") : undefined} aria-live="polite">
          {result && (result.ok ? "✓ Valid JSON" : `✗ Invalid JSON: ${result.message}`)}
        </div>
      )}
    </ModeForm>
  );
}
