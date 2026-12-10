import { useEffect, useRef, useState } from "react";
import { chat, generate } from "../api/backend";
import { buildSummary, formatChatReply } from "../lib/format";
import type { ChatRequest, Summary, ToolCall } from "../types";

export interface Run {
  running: boolean;
  stopped: boolean;
  answer: string;
  /** What the model wrote, without the tool calls that `answer` adds. */
  content: string;
  toolCalls?: ToolCall[];
  /** Set when the request asked for a JSON reply. */
  expectsJson: boolean;
  error: string;
  summary: Summary | null;
  start: number;
  firstAt: number | null;
  /** Time the run finished, or the latest clock tick while it is running. */
  end: number;
}

/** Sends one request at a time and exposes its progress. */
export function useOllamaRun() {
  const [run, setRun] = useState<Run | null>(null);
  const controller = useRef<AbortController | null>(null);
  const running = run?.running ?? false;

  const update = (changes: Partial<Run>) => setRun((prev) => prev && { ...prev, ...changes });

  // keep the timer moving while waiting for the model
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => update({ end: performance.now() }), 100);
    return () => clearInterval(timer);
  }, [running]);

  useEffect(() => () => controller.current?.abort(), []);

  async function send(request: ChatRequest) {
    const { signal } = (controller.current = new AbortController());
    const start = performance.now();
    setRun({
      running: true,
      stopped: false,
      answer: "",
      content: "",
      expectsJson: request.mode === "chat" && !!request.extras?.format,
      error: "",
      summary: null,
      start,
      firstAt: null,
      end: start,
    });

    try {
      if (request.mode === "chat") {
        const data = await chat(request.model, request.messages, request.tools, signal, request.extras);
        const now = performance.now();
        update({
          answer: formatChatReply(data),
          content: data.message?.content ?? "",
          toolCalls: data.message?.tool_calls?.length ? data.message.tool_calls : undefined,
          firstAt: now,
          summary: buildSummary(data, now - start),
        });
        return;
      }

      let answer = "";
      let firstAt: number | null = null;
      for await (const event of generate(request.model, request.prompt, signal)) {
        if (event.type === "text") {
          firstAt ??= performance.now();
          answer += event.text;
          update({ answer, content: answer, firstAt, end: performance.now() });
        } else if (event.type === "summary") {
          update({ summary: event });
        }
      }
    } catch (err) {
      // pressing Stop is not an error; any partial answer stays on screen
      if (signal.aborted) update({ stopped: true });
      else update({ error: (err as Error).message });
    } finally {
      update({ running: false, end: performance.now() });
    }
  }

  const stop = () => controller.current?.abort();

  return { run, send, stop };
}
