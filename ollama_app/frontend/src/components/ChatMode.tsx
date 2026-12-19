import { fromItems, newMessage, newTool, toMessageItem, toToolItem, type Item } from "../lib/items";
import { fromOptionFields, parsePayload, toOptionFields } from "../lib/payload";
import { useSaved } from "../lib/storage";
import type { ChatExtras, ChatRequest } from "../types";
import ItemList from "./ItemList";
import ModeForm, { type ModeProps } from "./ModeForm";
import OptionFields from "./OptionFields";
import PayloadDialog from "./PayloadDialog";
import PayloadTemplates from "./PayloadTemplates";

interface Props extends ModeProps {
  models: string[];
  onModelChange: (model: string) => void;
}

/** Lists of messages and optional tools, sent to /chat. */
export default function ChatMode(props: Props) {
  const [messages, setMessages] = useSaved<Item[]>("chat.messages", () => [newMessage()]);
  const [tools, setTools] = useSaved<Item[]>("chat.tools", []);
  // the text in each of Ollama's model option fields
  const [optionFields, setOptionFields] = useSaved<Record<string, string>>("chat.options", {});
  // false or true from the checkbox; a pasted payload can give a level such as "low"
  const [think, setThink] = useSaved<boolean | string>("chat.think", false);
  // other settings from a pasted payload, sent along with the messages
  const [extras, setExtras] = useSaved<ChatExtras>("chat.extras", {});
  const [loadNote, setLoadNote] = useSaved("chat.loadNote", "");

  function loadPayload(text: string) {
    const payload = parsePayload(text);
    const { messages, tools, model, ignored } = payload;
    setMessages(messages.map(toMessageItem));
    setTools(tools.map(toToolItem));
    const { options, think = false, ...others } = payload.extras;
    setOptionFields(toOptionFields(options ?? {}));
    setThink(think);
    setExtras(others);

    let note = `Loaded ${messages.length} message(s) and ${tools.length} tool(s).`;
    if (model) {
      const installed = props.models.find((name) => name === model || name === `${model}:latest`);
      if (installed) props.onModelChange(installed);
      else note += ` Model "${model}" isn't installed, so the selected model is unchanged.`;
    }
    if (ignored.length) note += ` Ignored: ${ignored.join(", ")}.`;
    setLoadNote(note);
    props.onError("");
  }

  function buildRequest(): ChatRequest {
    const sentMessages = fromItems(messages, "Message");
    if (!sentMessages.length) throw new Error("Tick or add at least one message.");
    const sentTools = fromItems(tools, "Tool");
    const options = fromOptionFields(optionFields);
    return {
      mode: "chat",
      model: props.model,
      messages: sentMessages,
      tools: sentTools.length ? sentTools : null,
      extras: { ...extras, think, ...(options && { options }) },
    };
  }

  return (
    <ModeForm {...props} buildRequest={buildRequest}>
      <PayloadDialog onLoad={loadPayload} />
      <div className="hint" aria-live="polite">
        {loadNote}
      </div>
      <PayloadTemplates model={props.model} />
      <div id="chat-inputs">
        <ItemList
          title="Messages"
          noun="message"
          items={messages}
          onChange={setMessages}
          createItem={newMessage}
          messageTools={tools}
        />
        <ItemList title="Tools" noun="tool" items={tools} onChange={setTools} createItem={newTool} />
      </div>
      <OptionFields values={optionFields} onChange={setOptionFields} />
      <label className="switch think">
        <input type="checkbox" checked={think !== false} onChange={(e) => setThink(e.target.checked)} />
        Think{typeof think === "string" && ` (${think})`}
      </label>
      {Object.keys(extras).length > 0 && (
        <div className="hint">
          Also sending: <code>{JSON.stringify(extras)}</code>{" "}
          <button type="button" onClick={() => setExtras({})}>
            Remove
          </button>
        </div>
      )}
    </ModeForm>
  );
}
