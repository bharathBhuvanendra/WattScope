import React from "react";
import { afterEach, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import ThemeControl from "../app/theme-control";
afterEach(() => {
  cleanup();
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});
it("switches themes, persists the choice, and restores it on remount", () => {
  const view = render(<ThemeControl />);
  expect(screen.getByRole("combobox", { name: "UI appearance" })).toHaveValue(
    "system",
  );
  fireEvent.change(screen.getByRole("combobox", { name: "UI appearance" }), {
    target: { value: "dark" },
  });
  expect(document.documentElement).toHaveAttribute("data-theme", "dark");
  expect(localStorage.getItem("wattscope-theme")).toBe("dark");
  view.unmount();
  delete document.documentElement.dataset.theme;
  render(<ThemeControl />);
  expect(screen.getByRole("combobox", { name: "UI appearance" })).toHaveValue(
    "dark",
  );
  fireEvent.change(screen.getByRole("combobox", { name: "UI appearance" }), {
    target: { value: "light" },
  });
  expect(document.documentElement).toHaveAttribute("data-theme", "light");
  fireEvent.change(screen.getByRole("combobox", { name: "UI appearance" }), {
    target: { value: "system" },
  });
  expect(document.documentElement).toHaveAttribute("data-theme", "system");
});
it("syncs a preference change from another tab", () => {
  render(<ThemeControl />);
  fireEvent(
    window,
    new StorageEvent("storage", { key: "wattscope-theme", newValue: "dark" }),
  );
  expect(screen.getByRole("combobox", { name: "UI appearance" })).toHaveValue(
    "dark",
  );
});
