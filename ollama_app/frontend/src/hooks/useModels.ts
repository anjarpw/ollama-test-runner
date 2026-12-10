import { useEffect, useState } from "react";
import { listModels } from "../api/backend";

/** Loads the installed models once and tracks which one is selected. */
export function useModels() {
  const [models, setModels] = useState<string[]>([]);
  const [model, setModel] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    listModels(controller.signal)
      .then(({ models: names, default: preferred }) => {
        if (!names.length) throw new Error("No models installed. Run `ollama pull <model>`.");
        setModels(names);
        setModel(names.includes(preferred) ? preferred : names[0]);
      })
      .catch((err: Error) => {
        if (!controller.signal.aborted) setError(`${err.message} Reload the page to try again.`);
      });
    return () => controller.abort();
  }, []);

  return { models, model, setModel, error };
}
