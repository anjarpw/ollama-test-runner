import { useEffect, useState } from "react";

// everything is kept under one key, so that a save writes a consistent whole
const KEY = "ollama-test-runner";

function readStore(): Record<string, unknown> {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return value !== null && typeof value === "object" && !Array.isArray(value) ? { ...value } : {};
  } catch {
    return {};
  }
}

const store = readStore();
let changed = false;

function save() {
  if (!changed) return;
  try {
    localStorage.setItem(KEY, JSON.stringify(store));
    changed = false;
  } catch (err) {
    console.warn("Couldn't save to localStorage:", err);
  }
}

// saved when a field loses focus, every 5 seconds, and when the page is closed or reloaded
addEventListener("focusout", save);
addEventListener("pagehide", save);
setInterval(save, 5000);

function keep(name: string, value: unknown) {
  store[name] = value;
  changed = true;
}

/** Drops every value whose name starts with the prefix. */
export function forget(prefix: string) {
  for (const name of Object.keys(store)) {
    if (!name.startsWith(prefix)) continue;
    delete store[name];
    changed = true;
  }
}

/** Like useState, but the value is saved under the name and restored from it. */
export function useSaved<T>(name: string, initial: T | (() => T)) {
  const [value, setValue] = useState<T>(() => {
    if (name in store) return store[name] as T;
    return typeof initial === "function" ? (initial as () => T)() : initial;
  });
  useEffect(() => keep(name, value), [name, value]);
  return [value, setValue] as const;
}
