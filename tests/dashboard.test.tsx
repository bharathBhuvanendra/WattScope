import React from "react";
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import Dashboard from "../app/page";
vi.mock("recharts", () => ({
  ResponsiveContainer: () => null,
  Area: () => null,
  AreaChart: () => null,
  CartesianGrid: () => null,
  Tooltip: () => null,
  XAxis: () => null,
  YAxis: () => null,
}));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
it("filters incomplete data and allows a visible building selection", () => {
  render(<Dashboard />);
  fireEvent.click(screen.getByRole("button", { name: "Incomplete data" }));
  expect(
    screen.queryByRole("button", { name: "Harbour Exchange" }),
  ).not.toBeInTheDocument();
  expect(
    screen.getByText(
      "Select a visible building to investigate its electricity readings.",
    ),
  ).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Cedar Market" }));
  expect(
    screen.getByRole("heading", { name: "Cedar Market" }),
  ).toBeInTheDocument();
  expect(screen.getByText("2025: May: missing reading.")).toBeInTheDocument();
  fireEvent.click(screen.getByText("View monthly data table"));
  expect(screen.getByText("Missing / invalid")).toBeInTheDocument();
});
it("loads API data and switches back without mixing sources", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValue({
        ok: true,
        json: async () => ({
          buildings: [
            {
              id: "real-1",
              name: "Source office",
              type: "office",
              readings: [],
            },
          ],
          fetchedAt: "2026-10-29T00:00:00Z",
        }),
      }),
  );
  render(<Dashboard />);
  fireEvent.change(screen.getByLabelText("Data source"), {
    target: { value: "api" },
  });
  expect(
    screen.queryByRole("button", { name: "Harbour Exchange" }),
  ).not.toBeInTheDocument();
  expect(
    await screen.findByRole("button", { name: "Source office" }),
  ).toBeInTheDocument();
  expect(screen.getByLabelText("Reporting year")).toHaveValue("2017");
  fireEvent.change(screen.getByLabelText("Data source"), {
    target: { value: "synthetic" },
  });
  expect(
    screen.getByRole("button", { name: "Harbour Exchange" }),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Source office" }),
  ).not.toBeInTheDocument();
});
it("shows an API error and retries successfully", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce({ ok: false })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          buildings: [
            { id: "real", name: "Retry office", type: "office", readings: [] },
          ],
          fetchedAt: "2026-10-29T00:00:00Z",
        }),
      }),
  );
  render(<Dashboard />);
  fireEvent.change(screen.getByLabelText("Data source"), {
    target: { value: "api" },
  });
  expect(await screen.findByRole("alert")).toHaveTextContent("Could not load");
  fireEvent.click(screen.getByRole("button", { name: "Retry API data" }));
  expect(
    await screen.findByRole("button", { name: "Retry office" }),
  ).toBeInTheDocument();
});
