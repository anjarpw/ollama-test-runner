import type { FormEvent, ReactNode } from "react";
import type { ChatRequest } from "../types";

/** What App passes to every mode. */
export interface ModeProps {
  hidden: boolean;
  model: string;
  running: boolean;
  onSend: (request: ChatRequest) => void;
  onStop: () => void;
  onError: (message: string) => void;
}

interface Props extends ModeProps {
  /** Checks the inputs and builds the request. Returns null if there is nothing to send. */
  buildRequest: () => ChatRequest | null;
  children: ReactNode;
}

/** A mode's inputs plus the Send and Stop buttons. */
export default function ModeForm({
  hidden,
  model,
  running,
  onSend,
  onStop,
  onError,
  buildRequest,
  children,
}: Props) {
  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    try {
      const request = buildRequest();
      if (!request) return;
      onError("");
      onSend(request);
    } catch (err) {
      onError(`Can't send: ${(err as Error).message}`);
    }
  }

  return (
    <form hidden={hidden} onSubmit={handleSubmit}>
      {children}
      <button type="submit" disabled={!model || running}>
        Send
      </button>{" "}
      {running && (
        <button type="button" onClick={onStop}>
          Stop
        </button>
      )}
    </form>
  );
}
