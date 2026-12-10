import { parseJson } from "./json";

/** One element of the messages or tools array, as a row in a list. */
export interface Item {
  id: number;
  /** Only ticked items are sent. */
  on: boolean;
  open: boolean;
  /** Set for a message with just role and content; `text` is then the content itself. */
  role?: string;
  /** Otherwise the whole element as JSON. */
  text: string;
}

let nextId = 1;

function createItem(text: string, role?: string, open = false): Item {
  return { id: nextId++, on: true, open, role, text };
}

export function newMessage(): Item {
  return createItem("", "user", true);
}

export function newTool(): Item {
  const template = {
    type: "function",
    function: { name: "", description: "", parameters: { type: "object", properties: {} } },
  };
  return createItem(JSON.stringify(template, null, 2), undefined, true);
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

/** Returns the row with the edited JSON in it. Throws if that isn't a usable message. */
export function applyMessageJson(item: Item, json: string): Item {
  const result = parseJson(json);
  if (!result.ok) throw new Error(`Not valid JSON: ${result.message}`);
  const { value } = result;
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("A message must be a JSON object.");
  }
  const { role, content } = value as Record<string, unknown>;
  if (typeof role !== "string" || !role) throw new Error('"role" is missing.');
  if (content != null && typeof content !== "string") throw new Error('"content" must be a string.');
  const next = toMessageItem(value);
  return { ...item, role: next.role, text: next.text };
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

/** The title and one-line preview shown on a row. Tools also list their parameters. */
export function describeItem(item: Item): { title: string; preview: string; params?: Param[] } {
  if (item.role !== undefined) return { title: item.role, preview: item.text };

  const result = parseJson(item.text);
  if (!result.ok) return { title: "invalid JSON", preview: item.text };
  const value = (result.value ?? {}) as {
    role?: unknown;
    content?: unknown;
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
  return {
    title: String(value.role ?? "object"),
    preview: String(value.content || JSON.stringify(value)),
  };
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
