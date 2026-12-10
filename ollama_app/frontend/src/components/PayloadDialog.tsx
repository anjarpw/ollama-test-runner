import { useEffect, useMemo, useRef, useState } from "react";
import { parseJson } from "../lib/json";
import { cleanupJson } from "../lib/payload";
import { useSaved } from "../lib/storage";

interface Props {
  /** Throws if the text can't be used; the message is shown in the dialog. */
  onLoad: (text: string) => void;
}

/** Whether the text is JSON already and, if not, what it converts to. */
function checkPayload(text: string) {
  if (!text.trim()) return null;
  const parsed = parseJson(text.trim());
  // a whole body wrapped in one string is valid JSON, but still has to be converted
  if (parsed.ok && typeof parsed.value !== "string") return { valid: true } as const;

  const problem = parsed.ok ? "This is one JSON string, with the payload inside it." : `Invalid JSON: ${parsed.message}`;
  try {
    return { valid: false, problem, converted: JSON.stringify(cleanupJson(text), null, 2) } as const;
  } catch {
    return { valid: false, problem, converted: null } as const;
  }
}

/** A button that opens a box for pasting a whole request body. */
export default function PayloadDialog({ onLoad }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [text, setText] = useSaved("paste.text", "");
  const [open, setOpen] = useSaved("paste.open", false);
  const [error, setError] = useState("");
  const check = useMemo(() => checkPayload(text), [text]);

  // also reopens the box after a reload
  useEffect(() => {
    if (open && !dialog.current!.open) dialog.current!.showModal();
  }, [open]);

  function load() {
    try {
      onLoad(text);
      setText("");
      setError("");
      dialog.current!.close();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  // this sits inside the chat form, so every button needs type="button"
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Paste payload
      </button>
      <dialog ref={dialog} className="popup wide" aria-labelledby="payload-title" onClose={() => setOpen(false)}>
        <h2 id="payload-title">Paste payload</h2>
        <textarea
          className="json"
          rows={24}
          aria-label="Request body"
          placeholder={'{"model": "...", "messages": [...], "tools": [...]}\n\nStringified or over-escaped JSON can be converted.'}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setError("");
          }}
        />
        <div aria-live="polite">
          {check?.valid && <div className="json-check ok">✓ Valid JSON</div>}
          {check && !check.valid && (
            <>
              <div className="json-check bad">✗ {check.problem}</div>
              {check.converted === null ? (
                <div className="json-check bad">✗ Can't be converted to JSON</div>
              ) : (
                <div className="json-check ok">✓ Can be converted to JSON. Convert it, then load it.</div>
              )}
            </>
          )}
        </div>
        <div className="payload-error" role="alert">
          {error}
        </div>
        {check?.valid ? (
          <button key="load" type="button" onClick={load}>
            Load
          </button>
        ) : (
          <button
            key="convert"
            type="button"
            disabled={!check?.converted}
            onClick={() => {
              setText(check!.converted!);
              setError("");
            }}
          >
            Convert
          </button>
        )}{" "}
        <button type="button" onClick={() => dialog.current!.close()}>
          Cancel
        </button>
      </dialog>
    </>
  );
}
