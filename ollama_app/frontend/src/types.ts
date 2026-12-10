export type Mode = "generate" | "chat";

export interface ToolCall {
  function: { name: string; arguments: Record<string, unknown> };
}

/** The fields Ollama adds to a finished reply. Durations are in nanoseconds. */
export interface OllamaUsage {
  total_duration?: number;
  load_duration?: number;
  prompt_eval_count?: number;
  eval_count?: number;
  eval_duration?: number;
}

/** One line of the server's /generate stream. */
export type GenerateEvent =
  | { type: "text"; text: string }
  | ({ type: "summary" } & Summary)
  | { type: "error"; message: string };

export interface ChatResponse extends OllamaUsage {
  message?: { content?: string; tool_calls?: ToolCall[] };
}

export interface Summary {
  wall_s: number;
  total_s: number;
  load_s: number;
  prompt_tokens: number;
  output_tokens: number;
  total_tokens: number;
  tokens_per_s: number | null;
}

/** Optional /chat settings besides messages and tools. */
export interface ChatExtras {
  options?: Record<string, unknown>;
  format?: string | object;
  think?: boolean | string;
  keep_alive?: string | number;
}

export type ChatRequest =
  | { mode: "generate"; model: string; prompt: string; isJson: boolean }
  | { mode: "chat"; model: string; messages: object[]; tools: object[] | null; extras?: ChatExtras };
