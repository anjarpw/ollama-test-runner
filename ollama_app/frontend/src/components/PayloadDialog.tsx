import { useRef, useState } from "react";

interface Props {
  /** Throws if the text can't be used; the message is shown in the dialog. */
  onLoad: (text: string) => void;
}

/** A button that opens a box for pasting a whole request body. */
export default function PayloadDialog({ onLoad }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState("");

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
      <button type="button" onClick={() => dialog.current!.showModal()}>
        Paste payload
      </button>
      <dialog ref={dialog} className="popup" aria-labelledby="payload-title">
        <h2 id="payload-title">Paste payload</h2>
        <textarea
          className="json"
          rows={14}
          aria-label="Request body"
          placeholder={'{"model": "...", "messages": [...], "tools": [...]}\n\nStringified or over-escaped JSON is fine.'}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setError("");
          }}
        />
        <div className="payload-error" role="alert">
          {error}
        </div>
        <button type="button" onClick={load}>
          Load
        </button>{" "}
        <button type="button" onClick={() => dialog.current!.close()}>
          Cancel
        </button>
      </dialog>
    </>
  );
}
