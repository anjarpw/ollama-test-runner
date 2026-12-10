interface Props {
  messages: string;
  tools: string;
  onMessagesChange: (messages: string) => void;
  onToolsChange: (tools: string) => void;
}

export default function ChatInputs({ messages, tools, onMessagesChange, onToolsChange }: Props) {
  return (
    <div id="chat-inputs">
      <label htmlFor="messages">Messages (JSON array)</label>
      <textarea
        id="messages"
        className="json"
        rows={6}
        placeholder='[{"role": "user", "content": "Hello"}]'
        value={messages}
        onChange={(e) => onMessagesChange(e.target.value)}
      />
      <label htmlFor="tools">Tools (JSON array, optional)</label>
      <textarea
        id="tools"
        className="json"
        rows={6}
        placeholder='[{"type": "function", "function": {"name": "...", "parameters": {}}}]'
        value={tools}
        onChange={(e) => onToolsChange(e.target.value)}
      />
    </div>
  );
}
