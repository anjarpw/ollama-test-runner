import { Fragment, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { flushSync } from "react-dom";
import { applyMessageJson, describeItem, toMessageJson, type Item } from "../lib/items";
import MessageDialog from "./MessageDialog";

const ROLES = ["system", "user", "assistant", "tool"];

interface Props {
  title: string;
  /** Singular, e.g. "message". */
  noun: string;
  items: Item[];
  onChange: Dispatch<SetStateAction<Item[]>>;
  createItem: () => Item;
  /** Gives each row a button that edits it as a message, in a popup. */
  jsonPopup?: boolean;
}

/** An array shown like a to-do list: tick, expand, edit or remove each element. */
export default function ItemList({ title, noun, items, onChange, createItem, jsonPopup }: Props) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const editing = items.findIndex((item) => item.id === editingId);

  function update(id: number, changes: Partial<Item>) {
    onChange((list) => list.map((item) => (item.id === id ? { ...item, ...changes } : item)));
  }

  const listRef = useRef<HTMLOListElement>(null);

  function add() {
    // render the new row first, so it can be scrolled into view
    flushSync(() => onChange((list) => [...list, createItem()]));
    listRef.current?.lastElementChild?.scrollIntoView({ block: "nearest" });
  }

  const ticked = items.filter((item) => item.on).length;

  return (
    <section>
      <h2>
        {title}{" "}
        <span>
          {ticked} of {items.length} ticked
        </span>
      </h2>
      <ol className="items" ref={listRef}>
        {items.map((item, index) => {
          const { title, preview, params } = describeItem(item);
          const name = `${noun} ${index + 1}`;
          return (
            <li key={item.id} className={item.on ? undefined : "off"}>
              <div className="item-row">
                <input
                  type="checkbox"
                  aria-label={`Send ${name}`}
                  checked={item.on}
                  onChange={(e) => update(item.id, { on: e.target.checked })}
                />
                <button
                  type="button"
                  className="item-toggle"
                  aria-expanded={item.open}
                  onClick={() => update(item.id, { open: !item.open })}
                >
                  <span>{item.open ? "▾" : "▸"}</span>
                  <span>{index + 1}.</span>
                  <strong>
                    {params ? (
                      <span className="param" title={preview || "No description."}>
                        {title}
                      </span>
                    ) : (
                      title
                    )}
                    {params && (
                      <>
                        (
                        {params.map((param, i) => (
                          <Fragment key={param.name}>
                            {i > 0 && ", "}
                            <span
                              className="param"
                              title={`${param.name} (${param.type}, ${param.required ? "required" : "optional"})\n${param.description}`}
                            >
                              {param.name}
                            </span>
                          </Fragment>
                        ))}
                        )
                      </>
                    )}
                  </strong>
                  <span className="item-preview">{preview}</span>
                </button>
                {jsonPopup && (
                  <button
                    type="button"
                    aria-label={`Edit JSON of ${name}`}
                    title="Edit as JSON"
                    onClick={() => setEditingId(item.id)}
                  >
                    {"{ }"}
                  </button>
                )}
                <button
                  type="button"
                  className="item-remove"
                  aria-label={`Remove ${name}`}
                  title="Remove"
                  onClick={() => onChange((list) => list.filter((other) => other.id !== item.id))}
                >
                  ×
                </button>
              </div>
              {item.open && (
                <div className="item-editor">
                  {item.role !== undefined && (
                    <select
                      aria-label={`Role of ${name}`}
                      value={item.role}
                      onChange={(e) => update(item.id, { role: e.target.value })}
                    >
                      {(ROLES.includes(item.role) ? ROLES : [...ROLES, item.role]).map((role) => (
                        <option key={role}>{role}</option>
                      ))}
                    </select>
                  )}
                  <textarea
                    aria-label={item.role === undefined ? `JSON of ${name}` : `Content of ${name}`}
                    className={item.role === undefined ? "json" : undefined}
                    rows={Math.min(Math.max(item.text.split("\n").length, 3), 20)}
                    value={item.text}
                    onChange={(e) => update(item.id, { text: e.target.value })}
                  />
                </div>
              )}
            </li>
          );
        })}
      </ol>
      <button type="button" onClick={add}>
        Add {noun}
      </button>
      {editing >= 0 && (
        <MessageDialog
          title={`Edit ${noun} ${editing + 1}`}
          initial={toMessageJson(items[editing])}
          onSave={(text) => {
            const next = applyMessageJson(items[editing], text);
            update(next.id, next);
          }}
          onClose={() => setEditingId(null)}
        />
      )}
    </section>
  );
}
