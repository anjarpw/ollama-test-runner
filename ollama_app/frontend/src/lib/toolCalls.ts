import type { Param, ToolDef } from "./items";

type JsonObject = Record<string, unknown>;

const isObject = (value: unknown): value is JsonObject =>
  value !== null && typeof value === "object" && !Array.isArray(value);

/** One argument of a tool call, as typed in its field. */
export interface ArgField {
  id: number;
  name: string;
  text: string;
  /** From the tool's schema. */
  param?: Param;
  /** What the call came with; the value is kept as it is while `text` is unchanged. */
  original?: { text: string; value: unknown };
  /** Added by hand, so its name can be edited. */
  custom?: boolean;
}

export interface CallField {
  id: number;
  name: string;
  args: ArgField[];
  /** The call it was read from, so that other keys such as "id" survive. */
  source: JsonObject;
  /** The arguments came as a JSON string, and go back as one. */
  stringified: boolean;
}

/** A message split into the fields of the popup. */
export interface MessageFields {
  role: string;
  content: string;
  calls: CallField[];
  source: JsonObject;
}

let nextId = Date.now();

export function newArg(name = "", param?: Param): ArgField {
  return { id: nextId++, name, text: "", param, custom: !name };
}

export function newCall(): CallField {
  return { id: nextId++, name: "", args: [], source: {}, stringified: false };
}

/** Gives a call one field for each parameter of its tool, besides the arguments it already has. */
export function withParams(call: CallField, tools: Map<string, ToolDef>): CallField {
  const params = tools.get(call.name)?.params ?? [];
  const kept = call.args
    .filter((arg) => arg.custom || arg.original || arg.text)
    .map((arg) => ({ ...arg, param: params.find((param) => param.name === arg.name) }));
  const missing = params
    .filter((param) => !kept.some((arg) => arg.name === param.name))
    .map((param) => newArg(param.name, param));
  return { ...call, args: [...kept, ...missing] };
}

function readCall(call: unknown, tools: Map<string, ToolDef>): CallField | null {
  if (!isObject(call) || !isObject(call.function)) return null;
  const { name, arguments: raw = {} } = call.function;
  if (typeof name !== "string") return null;

  let args: unknown = raw;
  if (typeof raw === "string") {
    try {
      args = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!isObject(args)) return null;

  const fields = Object.entries(args).map(([argName, value]): ArgField => {
    const text = typeof value === "string" ? value : JSON.stringify(value);
    return { id: nextId++, name: argName, text, original: { text, value } };
  });
  return withParams(
    { id: nextId++, name, args: fields, source: call, stringified: typeof raw === "string" },
    tools,
  );
}

/** Returns null for a message that can only be edited as JSON. */
export function toFields(message: unknown, tools: Map<string, ToolDef>): MessageFields | null {
  if (!isObject(message)) return null;
  const { role, content, tool_calls: toolCalls } = message;
  if (typeof role !== "string" || (content != null && typeof content !== "string")) return null;
  if (toolCalls != null && !Array.isArray(toolCalls)) return null;

  const calls: CallField[] = [];
  for (const call of toolCalls ?? []) {
    const field = readCall(call, tools);
    if (!field) return null;
    calls.push(field);
  }
  return { role, content: content ?? "", calls, source: message };
}

/** The value of an argument, typed as its tool's schema says. */
function readArg({ name, text, param, original }: ArgField, call: string): unknown {
  const type = param?.type;
  if (type === "string") return text;

  let parsed: { value: unknown } | null = null;
  try {
    parsed = { value: JSON.parse(text) };
  } catch {
    // not JSON
  }
  const checks: Record<string, [string, (value: unknown) => boolean]> = {
    number: ["a number", (value) => typeof value === "number"],
    integer: ["a whole number", Number.isInteger],
    boolean: ["true or false", (value) => typeof value === "boolean"],
    object: ["a JSON object", isObject],
    array: ["a JSON array", Array.isArray],
  };
  const check = type ? checks[type] : undefined;
  if (check) {
    const [expected, fits] = check;
    if (!parsed || !fits(parsed.value)) throw new Error(`${call}: "${name}" must be ${expected}.`);
    return parsed.value;
  }
  // no usable type: text stays text, anything else is read as JSON if it can be
  if (typeof original?.value === "string") return text;
  return parsed ? parsed.value : text;
}

function writeCall({ name, args, source, stringified }: CallField, index: number): JsonObject {
  const label = `Call ${index + 1}`;
  if (!name.trim()) throw new Error(`${label} needs a method name.`);

  const entries = new Map<string, unknown>();
  for (const arg of args) {
    const unchanged = arg.original && arg.text === arg.original.text;
    if (!unchanged && !arg.text) continue; // empty arguments are left out
    if (!arg.name.trim()) throw new Error(`${label} has an argument with no name.`);
    if (entries.has(arg.name)) throw new Error(`${label} has "${arg.name}" twice.`);
    entries.set(arg.name, unchanged ? arg.original!.value : readArg(arg, label));
  }

  const values = Object.fromEntries(entries);
  return {
    ...source,
    function: {
      ...(source.function as JsonObject | undefined),
      name: name.trim(),
      arguments: stringified ? JSON.stringify(values) : values,
    },
  };
}

/** Puts the fields back together as a message. Throws if a tool call can't be written. */
export function fromFields({ role, content, calls, source }: MessageFields): JsonObject {
  const message: JsonObject = { ...source, role, content };
  // leave a missing or null content as it was
  if (!content && source.content == null) {
    if ("content" in source) message.content = source.content;
    else delete message.content;
  }
  if (calls.length) message.tool_calls = calls.map(writeCall);
  else delete message.tool_calls;
  return message;
}
