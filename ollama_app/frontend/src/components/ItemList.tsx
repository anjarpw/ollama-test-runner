import { Fragment, useRef, type Dispatch, type SetStateAction } from "react";
import { flushSync } from "react-dom";
import { applyListJson, applyToolJson, describeItem, toListJson, viewMessage, type Item } from "../lib/items";
import { forget, useSaved } from "../lib/storage";
import JsonDialog from "./JsonDialog";
import MessageContent, { ToolReply } from "./MessageContent";
import MessageDialog from "./MessageDialog";

interface Props {
  title: string;
  /** Singular, e.g. "message". */
  noun: string;
  items: Item[];
  onChange: Dispatch<SetStateAction<Item[]>>;
  createItem: () => Item;
  /**
   * Makes this a list of messages: each row expands to a read-only view, and is edited as text,
   * tool calls or JSON. These are the tools its calls can name.
   */
  messageTools?: Item[];
}

/** An array shown like a to-do list: tick, edit in a popup, or remove each element. */
export default function ItemList({ title, noun, items, onChange, createItem, messageTools }: Props) {
  // the row in the popup; a new one isn't in the list until it is saved
  const [editing, setEditing] = useSaved<{ item: Item; json: boolean } | null>(`${noun}.editing`, null);
  const [editingAll, setEditingAll] = useSaved(`${noun}.editingAll`, false);
  // what is typed in a popup is saved too, until the popup is closed
  const draft = `draft.${noun}.`;
  // messages start expanded, so they are read in full until a row is closed
  const [collapsed, setCollapsed] = useSaved<number[]>(`${noun}.collapsed`, []);

  function toggle(id: number) {
    setCollapsed((ids) => (ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id]));
  }
  const position = items.findIndex((item) => item.id === editing?.item.id);

  function update(id: number, changes: Partial<Item>) {
    onChange((list) => list.map((item) => (item.id === id ? { ...item, ...changes } : item)));
  }

  const listRef = useRef<HTMLOListElement>(null);

  function save(next: Item) {
    if (position >= 0) return update(next.id, next);
    // render the new row first, so it can be scrolled into view
    flushSync(() => onChange((list) => [...list, next]));
    listRef.current?.lastElementChild?.scrollIntoView({ block: "nearest" });
  }

  const ticked = items.filter((item) => item.on).length;
  const popupTitle = position < 0 ? `Add ${noun}` : `Edit ${noun} ${position + 1}`;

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
          // a tool's reply is short enough to stay on its row
          const view = messageTools ? viewMessage(item) : null;
          const reply = view?.role === "tool" ? view : null;
          const expanded = !!messageTools && !reply && !collapsed.includes(item.id);
          return (
            <li key={item.id} className={item.on ? undefined : "off"}>
              <div className="item-row">
                <input
                  type="checkbox"
                  aria-label={`Send ${name}`}
                  checked={item.on}
                  onChange={(e) => update(item.id, { on: e.target.checked })}
                />
                {reply ? (
                  <div className="item-toggle">
                    <span className="fold" />
                    <span>{index + 1}.</span>
                    <strong>{reply.role}</strong>
                    <ToolReply view={reply} />
                  </div>
                ) : (
                  <button
                    type="button"
                    className={messageTools ? "item-toggle" : "item-toggle tool"}
                    aria-haspopup={messageTools ? undefined : "dialog"}
                    aria-expanded={messageTools ? expanded : undefined}
                    onClick={() => (messageTools ? toggle(item.id) : setEditing({ item, json: false }))}
                  >
                    {messageTools && (
                      <span className="fold" aria-hidden="true">
                        {expanded ? "▾" : "▸"}
                      </span>
                    )}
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
                    {!messageTools && <span className="item-preview">{preview}</span>}
                  </button>
                )}
                {messageTools && (
                  <>
                    <button
                      type="button"
                      aria-label={`Edit ${name}`}
                      onClick={() => setEditing({ item, json: false })}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      aria-label={`Edit JSON of ${name}`}
                      title="Edit as JSON"
                      onClick={() => setEditing({ item, json: true })}
                    >
                      {"{ }"}
                    </button>
                  </>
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
              {expanded && (
                <div className="message-view">
                  <MessageContent item={item} />
                </div>
              )}
            </li>
          );
        })}
      </ol>
      <button type="button" onClick={() => setEditing({ item: createItem(), json: false })}>
        Add {noun}
      </button>
      {messageTools && (
        <>
          {" "}
          <button type="button" onClick={() => setEditingAll(true)}>
            Edit all as JSON
          </button>
        </>
      )}
      {editingAll && (
        <JsonDialog
          title={`Edit all ${noun}s`}
          label={`${title} JSON`}
          initial={toListJson(items)}
          onSave={(text) => {
            const next = applyListJson(items, text);
            onChange(next);
          }}
          draft={`${draft}all`}
          onClose={() => {
            forget(draft);
            setEditingAll(false);
          }}
        />
      )}
      {editing &&
        (messageTools ? (
          <MessageDialog
            title={popupTitle}
            item={editing.item}
            tools={messageTools}
            startAsJson={editing.json}
            onSave={save}
            draft={draft}
            onClose={() => {
              forget(draft);
              setEditing(null);
            }}
          />
        ) : (
          <JsonDialog
            title={popupTitle}
            label={`${noun[0].toUpperCase()}${noun.slice(1)} JSON`}
            initial={editing.item.text}
            onSave={(text) => save(applyToolJson(editing.item, text))}
            draft={`${draft}text`}
            onClose={() => {
              forget(draft);
              setEditing(null);
            }}
          />
        ))}
    </section>
  );
}
