import { formatStats, formatSummary } from "../lib/format";
import type { Run } from "../hooks/useOllamaRun";

function outputText({ answer, running, summary }: Run) {
  if (answer) return answer;
  if (running) return "Thinking...";
  return summary ? "(empty response)" : "";
}

export default function ResponseView({ run, error }: { run: Run | null; error: string }) {
  return (
    <>
      <div id="output" aria-live="polite">
        {run && outputText(run)}
      </div>
      <div id="error" role="alert">
        {error || run?.error}
      </div>
      {run && <div id="stats">{formatStats(run.answer, run.start, run.firstAt, run.end)}</div>}
      <div id="summary">{run?.stopped ? "Stopped." : run?.summary && formatSummary(run.summary)}</div>
    </>
  );
}
