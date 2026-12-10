import { useRef } from "react";
import { parseJson } from "../lib/json";

interface Props {
  prompt: string;
  jsonMode: boolean;
  onPromptChange: (prompt: string) => void;
  onJsonModeChange: (jsonMode: boolean) => void;
}

export default function GenerateInput({ prompt, jsonMode, onPromptChange, onJsonModeChange }: Props) {
  const pasted = useRef(false);
  const result = jsonMode && prompt.trim() ? parseJson(prompt.trim()) : null;

  const tidy = (text: string) => {
    const parsed = parseJson(text.trim());
    return parsed.ok ? parsed.pretty : text;
  };

  return (
    <div>
      <label className="switch">
        <input
          type="checkbox"
          role="switch"
          checked={jsonMode}
          onChange={(e) => {
            onJsonModeChange(e.target.checked);
            if (e.target.checked) onPromptChange(tidy(prompt));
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
          onPromptChange(jsonMode && pasted.current ? tidy(text) : text);
          pasted.current = false;
        }}
        onBlur={() => jsonMode && onPromptChange(tidy(prompt))}
      />
      {jsonMode && (
        <div id="json-status" className={result ? (result.ok ? "ok" : "bad") : undefined} aria-live="polite">
          {result && (result.ok ? "✓ Valid JSON" : `✗ Invalid JSON: ${result.message}`)}
        </div>
      )}
    </div>
  );
}
