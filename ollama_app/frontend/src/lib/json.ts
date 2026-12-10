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

/**
 * The parts of a model's reply that are meant to be JSON: all of it when JSON was asked for,
 * otherwise its fenced JSON blocks, or all of it when it starts like an object or array.
 */
export function findJson(reply: string, expected: boolean): string[] {
  const text = reply.trim();
  if (!text) return [];
  if (expected) return [text];
  const blocks = [...text.matchAll(/^[ \t]*```([^\n`]*)\n([\s\S]*?)^[ \t]*```/gm)]
    .filter(([, language, body]) => (language.trim() ? /^json\b/i.test(language.trim()) : /^\s*[{[]/.test(body)))
    .map(([, , body]) => body.trim());
  if (blocks.length) return blocks;
  return /^[{[]/.test(text) ? [text] : [];
}
