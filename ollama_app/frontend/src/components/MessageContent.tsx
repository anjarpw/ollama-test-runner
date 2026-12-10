import { Fragment } from "react";
import { viewMessage, type Item, type MessageView } from "../lib/items";
import Markdown from "./Markdown";

/** Content that was escaped twice has "\n" written out where the line breaks should be. */
const isDoubleEscaped = (text: string) => !text.includes("\n") && text.includes("\\n");

const unescape = (text: string) =>
  text.replace(/\\([nt"])/g, (_, c: string) => (c === "n" ? "\n" : c === "t" ? "\t" : c));

function Text({ content }: { content: string }) {
  if (!isDoubleEscaped(content)) return <Markdown text={content} />;
  return (
    <>
      <p className="hint">
        Each <code>\n</code> is shown as a line break here. The content itself still has them as written.
      </p>
      <Markdown text={unescape(content)} />
    </>
  );
}

/** A tool's reply on one line: the method and the status it returned. */
export function ToolReply({ view }: { view: MessageView }) {
  return (
    <span className="tool-reply">
      {view.toolName ? <code>{view.toolName}</code> : <em>method not named</em>}
      {" — "}
      {view.content || <em>no status</em>}
      {view.extra.map(([key, value]) => ` · ${key}: ${value}`)}
    </span>
  );
}

/** A system, user or assistant message laid out for reading. */
export default function MessageContent({ item }: { item: Item }) {
  const view = viewMessage(item);
  // not a message object: show what is there
  if (!view) return <pre>{item.text}</pre>;

  return (
    <>
      {view.content && <Text content={view.content} />}
      {view.calls.length > 0 && (
        <ul className="call-list">
          {view.calls.map((call, i) => (
            <li key={i}>
              <code>
                <strong>{call.name}</strong>(
                {call.args.map(([name, value], a) => (
                  <Fragment key={name}>
                    {a > 0 && ", "}
                    <span className="param" title={name}>
                      {value}
                    </span>
                  </Fragment>
                ))}
                )
              </code>
            </li>
          ))}
        </ul>
      )}
      {view.extra.map(([key, value]) => (
        <div key={key} className="extra">
          <span>{key}</span>
          <Text content={value} />
        </div>
      ))}
      {!view.content && !view.calls.length && !view.extra.length && (
        <p className="hint">No content yet. Use Edit to write it.</p>
      )}
    </>
  );
}
