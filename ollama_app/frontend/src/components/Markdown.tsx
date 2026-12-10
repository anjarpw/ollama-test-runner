import type { ReactNode } from "react";

/**
 * Shows Markdown as React elements, so any HTML in the text stays plain text.
 * Handles what prompts tend to use: headings, lists, tables, code, quotes, bold, italic and links.
 */

// italic is only *like this*: underscores are common in names such as CF_changeHat
const INLINE = /(`[^`\n]+`|\*\*(?!\s)[^\n]+?(?<!\s)\*\*|\*(?![\s*])[^*\n]+?(?<!\s)\*|\[[^\]\n]+\]\(https?:\/\/[^\s)]+\))/;

function inline(text: string): ReactNode[] {
  // split with a capturing group puts the matches at the odd positions
  return text.split(INLINE).map((part, i) => {
    if (i % 2 === 0) return part;
    if (part.startsWith("`")) return <code key={i}>{part.slice(1, -1)}</code>;
    if (part.startsWith("**")) return <strong key={i}>{inline(part.slice(2, -2))}</strong>;
    if (part.startsWith("*")) return <em key={i}>{inline(part.slice(1, -1))}</em>;
    const split = part.indexOf("](");
    return (
      <a key={i} href={part.slice(split + 2, -1)} target="_blank" rel="noreferrer">
        {part.slice(1, split)}
      </a>
    );
  });
}

const FENCE = /^\s*```/;
const HEADING = /^ {0,3}(#{1,6})\s+(.*)$/;
const RULE = /^\s*([-*_])(\s*\1){2,}\s*$/;
const QUOTE = /^\s*>\s?/;
const ITEM = /^(\s*)([-*+]|\d+[.)])(\s+)(.*)$/;
const DIVIDER = /^\s*\|?(\s*:?-+:?\s*\|)+(\s*:?-+:?)?\s*$/;

const indentOf = (line: string) => line.length - line.trimStart().length;

const startsTable = (lines: string[], i: number) =>
  lines[i].trimStart().startsWith("|") && DIVIDER.test(lines[i + 1] ?? "");

const startsBlock = (lines: string[], i: number) =>
  [FENCE, HEADING, RULE, QUOTE, ITEM].some((pattern) => pattern.test(lines[i])) || startsTable(lines, i);

const cells = (row: string) =>
  row
    .trim()
    .replace(/^\||\|$/g, "")
    .split(/(?<!\\)\|/)
    .map((cell) => cell.trim().replace(/\\\|/g, "|"));

function blocks(lines: string[]): ReactNode[] {
  const out: ReactNode[] = [];
  let i = 0;
  while (i < lines.length) {
    const key = i;
    const line = lines[i];
    const heading = HEADING.exec(line);
    const item = ITEM.exec(line);

    if (!line.trim()) {
      i++;
    } else if (FENCE.test(line)) {
      const code: string[] = [];
      for (i++; i < lines.length && !FENCE.test(lines[i]); i++) code.push(lines[i]);
      i++;
      out.push(
        <pre key={key}>
          <code>{code.join("\n")}</code>
        </pre>,
      );
    } else if (heading) {
      // the page already uses h1 and h2
      const Tag = `h${Math.min(heading[1].length + 2, 6)}` as "h3" | "h4" | "h5" | "h6";
      out.push(<Tag key={key}>{inline(heading[2])}</Tag>);
      i++;
    } else if (RULE.test(line)) {
      out.push(<hr key={key} />);
      i++;
    } else if (startsTable(lines, i)) {
      const head = cells(line);
      const rows: string[][] = [];
      for (i += 2; i < lines.length && lines[i].trimStart().startsWith("|"); i++) rows.push(cells(lines[i]));
      out.push(
        <table key={key}>
          <thead>
            <tr>
              {head.map((cell, c) => (
                <th key={c}>{inline(cell)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, r) => (
              <tr key={r}>
                {row.map((cell, c) => (
                  <td key={c}>{inline(cell)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>,
      );
    } else if (QUOTE.test(line)) {
      const quoted: string[] = [];
      for (; i < lines.length && QUOTE.test(lines[i]); i++) quoted.push(lines[i].replace(QUOTE, ""));
      out.push(<blockquote key={key}>{blocks(quoted)}</blockquote>);
    } else if (item) {
      const indent = item[1].length;
      const ordered = /\d/.test(item[2]);
      const items: ReactNode[] = [];
      while (i < lines.length) {
        const next = ITEM.exec(lines[i]);
        if (!next || next[1].length !== indent || /\d/.test(next[2]) !== ordered) break;
        const offset = indent + next[2].length + next[3].length;
        const body = [next[4]];
        // everything indented further than the marker belongs to this item
        for (i++; i < lines.length; i++) {
          if (!lines[i].trim()) {
            const after = lines.slice(i).find((other) => other.trim());
            if (!after || indentOf(after) <= indent) break;
          } else if (indentOf(lines[i]) <= indent) {
            break;
          }
          body.push(lines[i].slice(Math.min(indentOf(lines[i]), offset)));
        }
        items.push(<li key={items.length}>{blocks(body)}</li>);
        // a blank line between two items doesn't end the list
        let after = i;
        while (after < lines.length && !lines[after].trim()) after++;
        if (ITEM.exec(lines[after] ?? "")?.[1].length === indent) i = after;
      }
      out.push(
        ordered ? (
          <ol key={key} start={parseInt(item[2], 10)}>
            {items}
          </ol>
        ) : (
          <ul key={key}>{items}</ul>
        ),
      );
    } else {
      const text = [line];
      for (i++; i < lines.length && lines[i].trim() && !startsBlock(lines, i); i++) text.push(lines[i]);
      // line breaks and indentation are kept, by the stylesheet
      out.push(<p key={key}>{inline(text.join("\n"))}</p>);
    }
  }
  return out;
}

export default function Markdown({ text }: { text: string }) {
  return <div className="markdown">{blocks(text.split(/\r?\n/))}</div>;
}
