import type { ChatResponse, OllamaUsage, Summary } from "../types";

/** What the model said, plus any tool calls it wants made. */
export function formatChatReply({ message }: ChatResponse): string {
  const parts: string[] = [];
  if (message?.content) parts.push(message.content);
  if (message?.tool_calls?.length) {
    parts.push("Tool calls:\n" + JSON.stringify(message.tool_calls, null, 2));
  }
  return parts.join("\n\n");
}

export function buildSummary(data: OllamaUsage, wallMs: number): Summary {
  const promptTokens = data.prompt_eval_count ?? 0;
  const outputTokens = data.eval_count ?? 0;
  const evalS = (data.eval_duration ?? 0) / 1e9;
  return {
    wall_s: wallMs / 1000,
    total_s: (data.total_duration ?? 0) / 1e9,
    load_s: (data.load_duration ?? 0) / 1e9,
    prompt_tokens: promptTokens,
    output_tokens: outputTokens,
    total_tokens: promptTokens + outputTokens,
    tokens_per_s: evalS ? outputTokens / evalS : null,
  };
}

/** Speed is measured from the first piece of text, so model loading doesn't skew it. */
export function formatStats(answer: string, start: number, firstAt: number | null, end: number) {
  const words = answer.split(/\s+/).filter(Boolean).length;
  const writing = firstAt === null ? 0 : (end - firstAt) / 1000;
  const speed = writing >= 0.1 ? (words / writing).toFixed(1) : "–";
  return `Words: ${words} | Time: ${((end - start) / 1000).toFixed(1)}s | Words/sec: ${speed}`;
}

export function formatSummary(s: Summary): string {
  return [
    "Server summary",
    `Wall time: ${s.wall_s.toFixed(2)}s`,
    `Ollama total: ${s.total_s.toFixed(2)}s`,
    `Load time: ${s.load_s.toFixed(2)}s`,
    `Prompt tokens: ${s.prompt_tokens}`,
    `Output tokens: ${s.output_tokens}`,
    `Total tokens: ${s.total_tokens}`,
    `Speed: ${s.tokens_per_s ? s.tokens_per_s.toFixed(1) + " tokens/s" : "–"}`,
  ].join("\n");
}
