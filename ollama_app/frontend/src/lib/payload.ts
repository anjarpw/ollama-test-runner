import type { ChatExtras } from "../types";
import { parseJson } from "./json";

type JsonObject = Record<string, unknown>;

const isObject = (value: unknown): value is JsonObject =>
  value !== null && typeof value === "object" && !Array.isArray(value);

function attempt(text: string): { value: unknown } | null {
  try {
    return { value: JSON.parse(text) };
  } catch {
    return null;
  }
}

/** Inside strings only: escapes raw line breaks and tabs, and backslashes that start no valid escape. */
const fixStrings = (text: string) =>
  text.replace(/"(?:[^"\\]|\\[\s\S])*"/g, (str) =>
    str.replace(
      /(\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))|\\|[\x00-\x1f]/g,
      (match, escape?: string) =>
        escape ?? (match === "\\" ? "\\\\" : JSON.stringify(match).slice(1, -1)),
    ),
  );

/** Removes one level of backslash escaping. */
const unescapeOnce = (text: string) =>
  text.replace(/\\(["\\/nrt])/g, (_, c: string) =>
    c === "n" ? "\n" : c === "r" ? "\r" : c === "t" ? "\t" : c,
  );

/**
 * Parses JSON that may be stringified or over-escaped, such as a body copied from a log.
 * Valid JSON is taken as it is; repairs are only tried when parsing fails.
 */
export function cleanupJson(text: string): unknown {
  let candidate = text.trim();
  for (let level = 0; level < 6; level++) {
    const found =
      attempt(candidate) ??
      attempt(fixStrings(candidate)) ??
      // \\" where \" was meant
      attempt(fixStrings(candidate.replace(/\\\\"/g, '\\"')));
    if (found) {
      if (typeof found.value !== "string") return found.value;
      candidate = found.value.trim(); // it was stringified: parse what is inside
      continue;
    }
    // drop any quotes around the whole text, then one level of escaping
    const next = unescapeOnce(candidate.replace(/^(["'`])([\s\S]*)\1$/, "$2")).trim();
    if (next === candidate) break;
    candidate = next;
  }
  try {
    JSON.parse(candidate);
  } catch (err) {
    throw new Error(`Couldn't clean this up into JSON: ${(err as Error).message}`);
  }
  throw new Error("Couldn't clean this up into JSON.");
}

function objectList(value: unknown, name: string): JsonObject[] {
  // the list itself is sometimes stringified inside the payload
  const list = typeof value === "string" ? cleanupJson(value) : value;
  if (!Array.isArray(list)) throw new Error(`"${name}" must be an array.`);
  list.forEach((item, i) => {
    if (!isObject(item)) throw new Error(`${name}[${i}] must be an object.`);
  });
  return list;
}

/** The model options that always have a field. All are numbers. */
export const OPTION_FIELDS = [
  { name: "temperature", step: "any", help: "Higher gives more varied answers; 0 is the most predictable." },
  { name: "num_ctx", step: "1", help: "Context window size, in tokens." },
  { name: "num_predict", step: "1", help: "Most tokens to generate; -1 for no limit." },
  { name: "top_k", step: "1", help: "Picks only from this many of the likeliest tokens." },
  { name: "top_p", step: "any", help: "Picks from the likeliest tokens adding up to this probability." },
  { name: "min_p", step: "any", help: "Drops tokens less likely than this, relative to the likeliest one." },
  { name: "repeat_penalty", step: "any", help: "Above 1 discourages repetition." },
  { name: "seed", step: "1", help: "The same seed and prompt give the same answer." },
];

const isNumberOption = (name: string) => OPTION_FIELDS.some((field) => field.name === name);

/** The text of each option's field: numbers as they are, any other option as JSON. */
export function toOptionFields(options: JsonObject): Record<string, string> {
  return Object.fromEntries(
    Object.entries(options)
      .filter(([, value]) => value !== null)
      .map(([name, value]) => [name, JSON.stringify(value)]),
  );
}

/** Reads the option fields back. Empty ones are left out. */
export function fromOptionFields(fields: Record<string, string>): JsonObject | undefined {
  const entries = Object.entries(fields).flatMap(([name, text]): [string, unknown][] => {
    if (!text.trim()) return [];
    const field = OPTION_FIELDS.find((option) => option.name === name);
    if (field) {
      // the input's own step check can't be relied on: it counts from the value first loaded
      if (field.step === "1" && !Number.isInteger(Number(text))) {
        throw new Error(`Option "${name}" must be a whole number.`);
      }
      return [[name, Number(text)]];
    }
    const result = parseJson(text);
    if (!result.ok) throw new Error(`Option "${name}" is not valid JSON: ${result.message}`);
    return [[name, result.value]];
  });
  return entries.length ? Object.fromEntries(entries) : undefined;
}

/** Cleans up a pasted /chat request body, checks it and splits it into its parts. */
export function parsePayload(text: string) {
  if (!text.trim()) throw new Error("Paste a payload first.");
  const body = cleanupJson(text);
  if (!isObject(body)) throw new Error('The payload must be a JSON object with "messages".');
  const { messages: rawMessages, tools: rawTools, model, options, format, think, keep_alive, ...rest } = body;

  const messages = objectList(rawMessages, "messages");
  if (!messages.length) throw new Error('"messages" must not be empty.');
  messages.forEach(({ role, content }, i) => {
    if (typeof role !== "string" || !role) throw new Error(`messages[${i}].role is missing.`);
    if (content != null && typeof content !== "string") {
      throw new Error(`messages[${i}].content must be a string.`);
    }
  });

  const tools = rawTools == null ? [] : objectList(rawTools, "tools");
  tools.forEach((tool, i) => {
    if (!isObject(tool.function) || typeof tool.function.name !== "string") {
      throw new Error(`tools[${i}].function.name is missing.`);
    }
  });

  if (model != null && typeof model !== "string") throw new Error('"model" must be a string.');

  const extras: ChatExtras = {};
  if (options != null) {
    if (!isObject(options)) throw new Error('"options" must be an object.');
    for (const [name, value] of Object.entries(options)) {
      if (isNumberOption(name) && value !== null && typeof value !== "number") {
        throw new Error(`options.${name} must be a number.`);
      }
    }
    extras.options = options;
  }
  if (format != null && format !== "") {
    if (typeof format !== "string" && !isObject(format)) {
      throw new Error('"format" must be "json" or a JSON schema object.');
    }
    extras.format = format;
  }
  if (think != null) {
    if (typeof think !== "boolean" && typeof think !== "string") {
      throw new Error('"think" must be true, false or a level such as "low".');
    }
    extras.think = think;
  }
  if (keep_alive != null) {
    if (typeof keep_alive !== "string" && typeof keep_alive !== "number") {
      throw new Error('"keep_alive" must be a duration such as "5m", or a number of seconds.');
    }
    extras.keep_alive = keep_alive;
  }

  return { messages, tools, model: model || null, extras, ignored: Object.keys(rest) };
}
