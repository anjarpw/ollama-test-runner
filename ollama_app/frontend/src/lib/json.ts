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
