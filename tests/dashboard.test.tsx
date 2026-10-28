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
afterEach(cleanup);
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
