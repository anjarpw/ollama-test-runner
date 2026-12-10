import { formatStats, formatSummary } from "../lib/format";
import { findJson } from "../lib/json";
import type { Run } from "../hooks/useOllamaRun";
import JsonCheck from "./JsonCheck";

function outputText({ answer, running, summary }: Run) {
  if (answer) return answer;
  if (running) return "Thinking...";
  return summary ? "(empty response)" : "";
}

export default function ResponseView({ run, error }: { run: Run | null; error: string }) {
  // checked once the reply is complete: half a reply is never valid
  const json = run && !run.running ? findJson(run.content, run.expectsJson) : [];

  return (
    <>
      <div id="output" aria-live="polite">
        {run && outputText(run)}
      </div>
      {json.map((text, i) => (
        <JsonCheck key={i} text={text} label={json.length > 1 ? `JSON block ${i + 1}` : "Reply"} />
      ))}
      {run?.toolCalls && <JsonCheck text={JSON.stringify(run.toolCalls)} label="Tool calls" />}
      <div id="error" role="alert">
        {error || run?.error}
      </div>
      {run && <div id="stats">{formatStats(run.answer, run.start, run.firstAt, run.end)}</div>}
      <div id="summary">{run?.stopped ? "Stopped." : run?.summary && formatSummary(run.summary)}</div>
    </>
  );
}
