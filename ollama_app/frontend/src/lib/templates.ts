/** A ready-made /chat request body, without its model. */
export interface PayloadTemplate {
  name: string;
  description: string;
  body: { messages: object[]; [field: string]: unknown };
}

const weatherTool = {
  type: "function",
  function: {
    name: "getWeather",
    description: "Get the current weather in a city",
    parameters: {
      type: "object",
      properties: {
        city: { type: "string", description: "City name, such as Jakarta" },
        unit: { type: "string", enum: ["celsius", "fahrenheit"], description: "Temperature unit" },
      },
      required: ["city"],
    },
  },
};

export const PAYLOAD_TEMPLATES: PayloadTemplate[] = [
  {
    name: "Basic chat",
    description: "A system message and a user message",
    body: {
      messages: [
        { role: "system", content: "You are a helpful assistant. Answer briefly." },
        { role: "user", content: "Why is the sky blue?" },
      ],
    },
  },
  {
    name: "Conversation",
    description: "Earlier turns, so the model answers a follow-up question",
    body: {
      messages: [
        { role: "user", content: "What is the capital of Indonesia?" },
        { role: "assistant", content: "The capital of Indonesia is Jakarta." },
        { role: "user", content: "Which island is it on?" },
      ],
    },
  },
  {
    name: "Tool call",
    description: "One tool, and a question that needs it",
    body: {
      messages: [{ role: "user", content: "What is the weather in Jakarta right now?" }],
      tools: [weatherTool],
    },
  },
  {
    name: "Tool reply",
    description: "The tool was called and has replied; the model writes the answer",
    body: {
      messages: [
        { role: "user", content: "What is the weather in Jakarta right now?" },
        {
          role: "assistant",
          content: "",
          tool_calls: [{ function: { name: "getWeather", arguments: { city: "Jakarta", unit: "celsius" } } }],
        },
        { role: "tool", tool_name: "getWeather", content: "31 degrees celsius, partly cloudy" },
      ],
      tools: [weatherTool],
    },
  },
  {
    name: "JSON reply",
    description: "A JSON schema in format that the reply has to follow",
    body: {
      messages: [{ role: "user", content: "Extract the person from this text as JSON: Maria is 34 and lives in Lisbon." }],
      format: {
        type: "object",
        properties: {
          name: { type: "string" },
          age: { type: "integer" },
          city: { type: "string" },
        },
        required: ["name", "age", "city"],
      },
      options: { temperature: 0 },
    },
  },
  {
    name: "Model settings",
    description: "A message with options, think and keep_alive",
    body: {
      messages: [{ role: "user", content: "Write a two-sentence story about a lighthouse." }],
      options: { temperature: 0.7, num_ctx: 4096, num_predict: 256, top_k: 40, top_p: 0.9, repeat_penalty: 1.1, seed: 42 },
      think: false,
      keep_alive: "5m",
    },
  },
];

/** The template as text to paste, with the model in front if there is one. */
export function toPayloadText({ body }: PayloadTemplate, model: string): string {
  return JSON.stringify(model ? { model, ...body } : body, null, 2);
}
