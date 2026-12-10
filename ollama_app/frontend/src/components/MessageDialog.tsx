import { useMemo, useState } from "react";
import { applyMessage, applyMessageJson, listTools, toMessageJson, type Item } from "../lib/items";
import { parseJson } from "../lib/json";
import { useSaved } from "../lib/storage";
import { fromFields, toFields, type MessageFields } from "../lib/toolCalls";
import JsonCheck from "./JsonCheck";
import Popup from "./Popup";
import ToolCallFields from "./ToolCallFields";

const ROLES = ["system", "user", "assistant", "tool"];

interface Props {
  title: string;
  item: Item;
  /** The tool rows, for the methods and arguments of tool calls. */
  tools: Item[];
  startAsJson: boolean;
  /** Prefix of the names the unsaved edit is kept under. */
  draft: string;
  onSave: (item: Item) => void;
  onClose: () => void;
}

/** A popup for editing one message, as fields (text, tool calls) or as JSON. */
export default function MessageDialog({ title, item, tools, startAsJson, draft, onSave, onClose }: Props) {
  const toolDefs = useMemo(() => listTools(tools), [tools]);
  const read = (json: string): MessageFields | null => {
    const result = parseJson(json);
    return result.ok ? toFields(result.value, toolDefs) : null;
  };

  const [json, setJson] = useSaved(`${draft}json`, () => toMessageJson(item));
  // null while the JSON is being edited
  const [fields, setFields] = useSaved(`${draft}fields`, () => (startAsJson ? null : read(json)));
  const [error, setError] = useState("");

  const readable = fields ?? read(json);
  const fieldsName = readable?.role === "assistant" || readable?.calls.length ? "Tool calls" : "Text";

  function change(changes: Partial<MessageFields>) {
    setFields((current) => current && { ...current, ...changes });
    setError("");
  }

  /** Runs something that may reject the text, and shows why if it does. */
  function attempt(action: () => void) {
    try {
      action();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  const canSave = fields ? !!(fields.content.trim() || fields.calls.length) : parseJson(json).ok;

  return (
    <Popup title={title} onClose={onClose}>
      <div className="views" role="group" aria-label="Edit as">
        <button
          type="button"
          aria-pressed={!!fields}
          disabled={!readable}
          onClick={() => {
            setFields(readable);
            setError("");
          }}
        >
          {fieldsName}
        </button>
        <button
          type="button"
          aria-pressed={!fields}
          onClick={() =>
            attempt(() => {
              if (!fields) return;
              setJson(JSON.stringify(fromFields(fields), null, 2));
              setFields(null);
              setError("");
            })
          }
        >
          JSON
        </button>
      </div>

      {fields ? (
        <>
          <label className="role">
            Role
            <select value={fields.role} onChange={(e) => change({ role: e.target.value })}>
              {(ROLES.includes(fields.role) ? ROLES : [...ROLES, fields.role]).map((role) => (
                <option key={role}>{role}</option>
              ))}
            </select>
          </label>
          <textarea
            aria-label="Content"
            placeholder="Content"
            rows={fields.role === "assistant" ? 5 : 18}
            value={fields.content}
            onChange={(e) => change({ content: e.target.value })}
          />
          {(fields.role === "assistant" || fields.calls.length > 0) && (
            <ToolCallFields calls={fields.calls} tools={toolDefs} onChange={(calls) => change({ calls })} />
          )}
        </>
      ) : (
        <>
          <textarea
            className="json"
            rows={22}
            aria-label="Message JSON"
            value={json}
            onChange={(e) => {
              setJson(e.target.value);
              setError("");
            }}
          />
          <JsonCheck text={json} />
        </>
      )}

      <div className="payload-error" role="alert">
        {error}
      </div>
      <button
        type="button"
        disabled={!canSave}
        onClick={(e) => {
          const dialog = e.currentTarget.closest("dialog")!;
          attempt(() => {
            onSave(fields ? applyMessage(item, fromFields(fields)) : applyMessageJson(item, json));
            dialog.close();
          });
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
