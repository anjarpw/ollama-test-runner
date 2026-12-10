import { useEffect, useRef, useState } from "react";

interface Props {
  title: string;
  initial: string;
  /** Throws if the text can't be used; the message is shown in the dialog. */
  onSave: (text: string) => void;
  onClose: () => void;
}

/** A popup for editing one message as JSON. It is open for as long as it is rendered. */
export default function MessageDialog({ title, initial, onSave, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState(initial);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!dialog.current!.open) dialog.current!.showModal();
  }, []);

  function save() {
    try {
      onSave(text);
      dialog.current!.close();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  // this sits inside the chat form, so every button needs type="button"
  return (
    <dialog ref={dialog} className="popup" aria-label={title} onClose={onClose}>
      <h2>{title}</h2>
      <textarea
        className="json"
        rows={16}
        aria-label="Message JSON"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setError("");
        }}
      />
      <div className="payload-error" role="alert">
        {error}
      </div>
      <button type="button" onClick={save}>
        Save
      </button>{" "}
      <button type="button" onClick={() => dialog.current!.close()}>
        Cancel
      </button>
    </dialog>
  );
}
