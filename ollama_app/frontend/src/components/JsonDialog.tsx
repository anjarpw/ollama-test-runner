import { useState } from "react";
import { parseJson } from "../lib/json";
import { useSaved } from "../lib/storage";
import JsonCheck from "./JsonCheck";
import Popup from "./Popup";

interface Props {
  title: string;
  /** What the text box holds, e.g. "Tool JSON". */
  label: string;
  initial: string;
  /** The name the unsaved text is kept under. */
  draft: string;
  /** Throws if the text can't be used; the message is shown in the dialog. */
  onSave: (text: string) => void;
  onClose: () => void;
}

/** A popup for editing a tool, or a whole list, as JSON. */
export default function JsonDialog({ title, label, initial, draft, onSave, onClose }: Props) {
  const [text, setText] = useSaved(draft, initial);
  const [error, setError] = useState("");

  return (
    <Popup title={title} onClose={onClose}>
      <textarea
        className="json"
        rows={22}
        aria-label={label}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setError("");
        }}
      />
      <JsonCheck text={text} />
      <div className="payload-error" role="alert">
        {error}
      </div>
      <button
        type="button"
        disabled={!parseJson(text).ok}
        onClick={(e) => {
          try {
            onSave(text);
            e.currentTarget.closest("dialog")!.close();
          } catch (err) {
            setError((err as Error).message);
          }
        }}
      >
        Save
      </button>{" "}
      <button type="button" onClick={(e) => e.currentTarget.closest("dialog")!.close()}>
        Cancel
      </button>
    </Popup>
  );
}
