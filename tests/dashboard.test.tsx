import React from "react";
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import Dashboard from "../app/dashboard";
import Page from "../app/page";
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
  window.history.replaceState(null, "", "/");
});
it("restores API data and matching attribution after leaving and returning", async () => {
  const fetchMock = vi
    .fn()
    .mockResolvedValue({
      ok: true,
      json: async () => ({
        buildings: [
          {
            id: "public-1",
            name: "Public office",
            type: "office",
            readings: [],
          },
        ],
        fetchedAt: "2026-10-29T00:00:00Z",
      }),
    });
  vi.stubGlobal("fetch", fetchMock);
  const first = render(<Dashboard />);
  fireEvent.change(screen.getByLabelText("Data source"), {
    target: { value: "api" },
  });
  await screen.findByRole("button", { name: "Public office" });
  expect(new URL(window.location.href).searchParams.get("source")).toBe("api");
  const returnUrl = window.location.href;
  first.unmount();
  window.history.pushState(null, "", "/data/README.md");
  window.history.replaceState(null, "", returnUrl);
  const source = new URL(returnUrl).searchParams.get("source") ?? undefined;
  render(await Page({ searchParams: Promise.resolve({ source }) }));
  expect(screen.getByLabelText("Data source")).toHaveValue("api");
  expect(screen.getByLabelText("Reporting year")).toHaveValue("2017");
  expect(screen.getByText("Public historical dataset")).toBeInTheDocument();
  expect(screen.queryByText("Synthetic dataset")).not.toBeInTheDocument();
  expect(
    await screen.findByRole("button", { name: "Public office" }),
  ).toBeInTheDocument();
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(
    screen.queryByRole("button", { name: "Harbour Exchange" }),
  ).not.toBeInTheDocument();
});
it("keeps API attribution on a failed return request without synthetic fallback", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
  render(await Page({ searchParams: Promise.resolve({ source: "api" }) }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Could not load");
  expect(screen.getByText("Public historical dataset")).toBeInTheDocument();
  expect(screen.queryByText("Synthetic dataset")).not.toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Harbour Exchange" }),
  ).not.toBeInTheDocument();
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
    vi.fn().mockResolvedValue({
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
