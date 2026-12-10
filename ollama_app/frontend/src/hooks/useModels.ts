import { useEffect, useState } from "react";
import { listModels } from "../api/backend";
import { useSaved } from "../lib/storage";

/** Loads the installed models once and tracks which one is selected. */
export function useModels() {
  const [models, setModels] = useState<string[]>([]);
  const [model, setModel] = useSaved("model", "");
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    listModels(controller.signal)
      .then(({ models: names, default: preferred }) => {
        if (!names.length) throw new Error("No models installed. Run `ollama pull <model>`.");
        setModels(names);
        const fallback = names.includes(preferred) ? preferred : names[0];
        // keep the one chosen last time, if it is still installed
        setModel((last) => (names.includes(last) ? last : fallback));
      })
      .catch((err: Error) => {
        if (!controller.signal.aborted) setError(`${err.message} Reload the page to try again.`);
      });
    return () => controller.abort();
  }, [setModel]);

  // a restored name counts only once the list is there
  return { models, model: models.length ? model : "", setModel, error };
}
