import { useEffect, useState } from "react";
import { useSaved } from "../lib/storage";
import { PAYLOAD_TEMPLATES, toPayloadText } from "../lib/templates";

/** A folding section of example request bodies to copy into the Paste payload box. */
export default function PayloadTemplates({ model }: { model: string }) {
  const [open, setOpen] = useSaved("templates.open", false);
  const [result, setResult] = useState<{ name: string; ok: boolean } | null>(null);

  // the button goes back to "Copy" after a moment; a failure stays until the next try
  useEffect(() => {
    if (!result?.ok) return;
    const timer = setTimeout(() => setResult(null), 2000);
    return () => clearTimeout(timer);
  }, [result]);

  async function copy(name: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setResult({ name, ok: true });
    } catch {
      // refused, or the page isn't on localhost or HTTPS
      setResult({ name, ok: false });
    }
  }

  return (
    <details className="templates" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>Payload templates</summary>
      <p className="hint">
        Copy one, press <strong>Paste payload</strong>, then paste and edit it there. Click a name to see its JSON.
      </p>
      <ul>
        {PAYLOAD_TEMPLATES.map((template) => {
          const { name, description } = template;
          const text = toPayloadText(template, model);
          const copied = result?.ok && result.name === name;
          return (
            <li key={name}>
              <details>
                <summary>
                  <strong>{name}</strong> <span>{description}</span>
                </summary>
                <pre className="json">{text}</pre>
              </details>
              <button type="button" aria-label={`Copy ${name} template`} onClick={() => copy(name, text)}>
                {copied ? "✓ Copied" : "Copy"}
              </button>
            </li>
          );
        })}
      </ul>
      <div className="hint" role="status">
        {result &&
          (result.ok
            ? `Copied the ${result.name} template.`
            : `Couldn't copy the ${result.name} template. Click its name, then select and copy the JSON.`)}
      </div>
    </details>
  );
}
