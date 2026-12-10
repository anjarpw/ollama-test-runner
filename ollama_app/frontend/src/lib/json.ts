export type ParseResult =
  | { ok: true; value: unknown; pretty: string }
  | { ok: false; message: string };

export function parseJson(text: string): ParseResult {
  try {
    const value: unknown = JSON.parse(text);
    return { ok: true, value, pretty: JSON.stringify(value, null, 2) };
  } catch (err) {
    return { ok: false, message: (err as Error).message };
  }
}

/** Parses text that must hold a JSON array of objects. Empty optional text gives null. */
export function parseJsonArray(text: string, label: string, { optional = false } = {}) {
  const trimmed = text.trim();
  if (!trimmed) {
    if (optional) return null;
    throw new Error(`${label} is required.`);
  }
  const result = parseJson(trimmed);
  if (!result.ok) throw new Error(`${label} is not valid JSON: ${result.message}`);
  const { value, pretty } = result;
  if (!Array.isArray(value)) throw new Error(`${label} must be a JSON array.`);
  if (!value.length && !optional) throw new Error(`${label} must not be empty.`);
  if (!value.every((item) => item !== null && typeof item === "object" && !Array.isArray(item))) {
    throw new Error(`${label} must contain only objects.`);
  }
  return { value: value as object[], pretty };
}
