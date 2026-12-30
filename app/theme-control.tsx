"use client";

import { useLayoutEffect, useSyncExternalStore } from "react";
import { Moon, Sun, Monitor } from "lucide-react";

type Theme = "system" | "light" | "dark";
const key = "wattscope-theme";
function preference(): Theme {
  try {
    const value =
      document.documentElement.dataset.theme ?? localStorage.getItem(key);
    return value === "light" || value === "dark" ? value : "system";
  } catch {
    return "system";
  }
}
function subscribe(callback: () => void) {
  const syncStorage = (event: StorageEvent) => {
    if (event.key === key || event.key === null) {
      document.documentElement.dataset.theme =
        event.newValue === "light" || event.newValue === "dark"
          ? event.newValue
          : "system";
      callback();
    }
  };
  window.addEventListener("storage", syncStorage);
  window.addEventListener("wattscope-theme-change", callback);
  return () => {
    window.removeEventListener("storage", syncStorage);
    window.removeEventListener("wattscope-theme-change", callback);
  };
}

export default function ThemeControl() {
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = preference();
  }, []);
  const theme = useSyncExternalStore(
    subscribe,
    preference,
    () => "system" as Theme,
  );
  const Icon = theme === "dark" ? Moon : theme === "light" ? Sun : Monitor;
  return (
    <label
      className="appearance-picker"
      title="Default follows your device’s appearance"
    >
      <Icon size={15} aria-hidden="true" />
      <select
        aria-label="UI appearance"
        value={theme}
        onChange={(event) => {
          const value = event.target.value;
          document.documentElement.dataset.theme = value;
          try {
            localStorage.setItem(key, value);
          } catch {
            /* Keep the session preference. */
          }
          window.dispatchEvent(new Event("wattscope-theme-change"));
        }}
      >
        <option value="system">Default</option>
        <option value="light">Light</option>
        <option value="dark">Dark</option>
      </select>
    </label>
  );
}
