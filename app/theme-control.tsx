"use client";

import { useSyncExternalStore } from "react";
import { Moon, Sun, Monitor } from "lucide-react";
import { Button } from "./ui";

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
  const theme = useSyncExternalStore(subscribe, preference, () => "system" as Theme);
  return (
    <fieldset className="theme-control">
      <legend>Appearance</legend>
      <div className="theme-options">
        {(
          [
            { value: "dark", label: "Dark", Icon: Moon },
            { value: "light", label: "Light", Icon: Sun },
            { value: "system", label: "System", Icon: Monitor },
          ] as const
        ).map(({ value, label, Icon }) => (
          <Button
            key={value}
            type="button"
            className="theme-option"
            aria-pressed={theme === value}
            onClick={() => {
              document.documentElement.dataset.theme = value;
              try {
                localStorage.setItem(key, value);
              } catch {
                /* Allow session-only preference. */
              }
              window.dispatchEvent(new Event("wattscope-theme-change"));
            }}
          >
            <Icon aria-hidden="true" />
            {label}
          </Button>
        ))}
      </div>
    </fieldset>
  );
}

