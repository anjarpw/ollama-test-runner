import { parseJson } from "../lib/json";

/** Says whether some text is valid JSON. Says nothing about blank text. */
export default function JsonCheck({ text, label }: { text: string; label?: string }) {
  const result = text.trim() ? parseJson(text.trim()) : null;

  return (
    <div className={result ? `json-check ${result.ok ? "ok" : "bad"}` : "json-check"} aria-live="polite">
      {result && label && `${label}: `}
      {result && (result.ok ? "✓ Valid JSON" : `✗ Invalid JSON: ${result.message}`)}
    </div>
  );
}
