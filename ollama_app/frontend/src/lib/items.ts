import { parseJson } from "./json";

/** One element of the messages or tools array, as a row in a list. */
export interface Item {
  id: number;
  /** Only ticked items are sent. */
  on: boolean;
  /** Set for a message with just role and content; `text` is then the content itself. */
  role?: string;
  /** Otherwise the whole element as JSON. */
  text: string;
}

// starts at the time, so rows made after a reload don't repeat the ids of restored ones
let nextId = Date.now();

function createItem(text: string, role?: string): Item {
  return { id: nextId++, on: true, role, text };
}

export function newMessage(): Item {
  return createItem("", "user");
}

export function newTool(): Item {
  const template = {
    type: "function",
    function: { name: "", description: "", parameters: { type: "object", properties: {} } },
  };
  return createItem(JSON.stringify(template, null, 2));
}

export function toMessageItem(message: object): Item {
  const { role, content, ...rest } = message as Record<string, unknown>;
  if (typeof role === "string" && typeof content === "string" && !Object.keys(rest).length) {
    return createItem(content, role);
  }
  return toToolItem(message);
}

export function toToolItem(tool: object): Item {
  return createItem(JSON.stringify(tool, null, 2));
}

/** A message row as the whole JSON object, for editing. */
export function toMessageJson({ role, text }: Item): string {
  return role === undefined ? text : JSON.stringify({ role, content: text }, null, 2);
}

function readJson(json: string): unknown {
  const result = parseJson(json);
  if (!result.ok) throw new Error(`Not valid JSON: ${result.message}`);
  return result.value;
}

/** Throws if the value isn't a usable message. */
function checkMessage(value: unknown): Item {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("A message must be a JSON object.");
  }
  const { role, content } = value as Record<string, unknown>;
  if (typeof role !== "string" || !role) throw new Error('"role" is missing.');
  if (content != null && typeof content !== "string") throw new Error('"content" must be a string.');
  return toMessageItem(value);
}

/** Returns the row with the edited message in it. Throws if that isn't a usable message. */
export function applyMessage(item: Item, message: unknown): Item {
  const next = checkMessage(message);
  return { ...item, role: next.role, text: next.text };
}

export function applyMessageJson(item: Item, json: string): Item {
  return applyMessage(item, readJson(json));
}

/** Returns the row with the edited tool in it. Throws if that isn't a JSON object. */
export function applyToolJson(item: Item, json: string): Item {
  const value = readJson(json);
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("A tool must be a JSON object.");
  }
  return { ...item, text: json };
}

/** All the message rows as one JSON array. A row that isn't valid JSON is put in as it is. */
export function toListJson(items: Item[]): string {
  if (!items.length) return "[]";
  const elements = items.map((item) => toMessageJson(item).replace(/^/gm, "  "));
  return `[\n${elements.join(",\n")}\n]`;
}

/**
 * Returns the rows for an edited array. A message that is unchanged keeps its row, and so its tick.
 * If none were added or removed, changed messages keep the row at the same position.
 */
export function applyListJson(items: Item[], json: string): Item[] {
  const value = readJson(json);
  if (!Array.isArray(value)) throw new Error("Messages must be a JSON array.");
  const next = value.map((element, index) => {
    try {
      return checkMessage(element);
    } catch (err) {
      throw new Error(`Message ${index + 1}: ${(err as Error).message}`);
    }
  });
  const unused = new Set(items);
  const matches = next.map((row) => {
    const same = [...unused].find((item) => item.role === row.role && item.text === row.text);
    if (same) unused.delete(same);
    return same;
  });
  return next.map((row, index) => {
    let match = matches[index];
    if (!match && next.length === items.length && unused.delete(items[index])) match = items[index];
    return match ? { ...match, role: row.role, text: row.text } : row;
  });
}

export interface Param {
  name: string;
  type: string;
  description: string;
  required: boolean;
}

/** The parameters listed in a function's JSON schema. */
function listParams(schema: unknown): Param[] {
  const { properties, required } = (schema ?? {}) as { properties?: unknown; required?: unknown };
  return Object.entries(properties ?? {}).map(([name, property]) => {
    const { type, description } = (property ?? {}) as { type?: unknown; description?: unknown };
    return {
      name,
      type: String(type ?? "any"),
      description: String(description ?? "No description."),
      required: Array.isArray(required) && required.includes(name),
    };
  });
}

export interface ToolDef {
  description: string;
  params: Param[];
}

/** The functions the tool rows declare, by name. */
export function listTools(items: Item[]): Map<string, ToolDef> {
  const tools = new Map<string, ToolDef>();
  for (const item of items) {
    const result = parseJson(item.text);
    if (!result.ok) continue;
    const { name, description, parameters } =
      (result.value as { function?: Record<string, unknown> } | null)?.function ?? {};
    if (typeof name !== "string" || !name) continue;
    tools.set(name, { description: String(description ?? ""), params: listParams(parameters) });
  }
  return tools;
}

/** A message as it is shown when its row is expanded. */
export interface MessageView {
  role: string;
  content: string;
  /** For a tool's reply, the method it answers. */
  toolName: string;
  calls: { name: string; args: [string, string][] }[];
  /** Any other keys of the message. */
  extra: [string, string][];
}

const show = (value: unknown) => (typeof value === "string" ? value : JSON.stringify(value));

function viewCall(call: unknown): MessageView["calls"][number] {
  const { name, arguments: raw } =
    (call as { function?: { name?: unknown; arguments?: unknown } } | null)?.function ?? {};
  let args = raw;
  if (typeof raw === "string") {
    const result = parseJson(raw);
    if (result.ok) args = result.value;
  }
  const entries: [string, string][] =
    args !== null && typeof args === "object" && !Array.isArray(args)
      ? Object.entries(args).map(([key, value]) => [key, JSON.stringify(value)])
      : args === undefined
        ? []
        : [["arguments", show(args)]];
  return { name: String(name || "unnamed"), args: entries };
}

/** Returns null for a row that isn't a message object. */
export function viewMessage(item: Item): MessageView | null {
  if (item.role !== undefined) {
    return { role: item.role, content: item.text, toolName: "", calls: [], extra: [] };
  }
  const result = parseJson(item.text);
  const value = result.ok ? result.value : null;
  if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
  const { role, content, tool_calls, tool_name, ...rest } = value as Record<string, unknown>;
  return {
    role: String(role ?? "object"),
    content: content == null ? "" : show(content),
    toolName: tool_name == null ? "" : String(tool_name),
    calls: Array.isArray(tool_calls) ? tool_calls.map(viewCall) : [],
    extra: Object.entries(rest).map(([key, other]) => [key, show(other)]),
  };
}

/** The title and one-line preview shown on a row. Tools also list their parameters. */
export function describeItem(item: Item): { title: string; preview: string; params?: Param[] } {
  if (item.role !== undefined) return { title: item.role, preview: item.text };

  const result = parseJson(item.text);
  if (!result.ok) return { title: "invalid JSON", preview: item.text };
  const value = (result.value ?? {}) as {
    function?: { name?: unknown; description?: unknown; parameters?: unknown };
  };
  if (value.function) {
    const { name, description, parameters } = value.function;
    return {
      title: String(name || "unnamed tool"),
      preview: String(description ?? ""),
      params: listParams(parameters),
    };
  }
  const message = viewMessage(item);
  if (!message) return { title: "object", preview: item.text };
  const calls = message.calls.map(
    ({ name, args }) => `${name}(${args.map(([key, text]) => `${key}: ${text}`).join(", ")})`,
  );
  const preview = [message.toolName, message.content, ...calls].filter(Boolean).join(" · ");
  return { title: message.role, preview };
}

/** Builds the array to send from the ticked items. Errors name the row, e.g. "Tool 2". */
export function fromItems(items: Item[], label: string): object[] {
  return items.flatMap((item, index) => {
    if (!item.on) return [];
    const name = `${label} ${index + 1}`;
    if (item.role !== undefined) {
      if (!item.text.trim()) throw new Error(`${name} has no content.`);
      return [{ role: item.role, content: item.text }];
    }
    const result = parseJson(item.text);
    if (!result.ok) throw new Error(`${name} is not valid JSON: ${result.message}`);
    const { value } = result;
    if (value === null || typeof value !== "object" || Array.isArray(value)) {
      throw new Error(`${name} must be a JSON object.`);
    }
    return [value];
  });
}
