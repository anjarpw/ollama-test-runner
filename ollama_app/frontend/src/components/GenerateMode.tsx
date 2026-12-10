import { useSaved } from "../lib/storage";
import type { ChatRequest } from "../types";
import ModeForm, { type ModeProps } from "./ModeForm";

/** One prompt, sent to /generate. */
export default function GenerateMode(props: ModeProps) {
  const [prompt, setPrompt] = useSaved("prompt", "");

  function buildRequest(): ChatRequest | null {
    const text = prompt.trim();
    return text ? { mode: "generate", model: props.model, prompt: text } : null;
  }

  return (
    <ModeForm {...props} buildRequest={buildRequest}>
      <textarea
        aria-label="Prompt"
        rows={4}
        required
        placeholder="Ask something..."
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
      />
    </ModeForm>
  );
}
