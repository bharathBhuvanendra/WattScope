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
  const fetchMock = vi.fn().mockResolvedValue({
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
  fireEvent.click(screen.getByRole("button", { name: "Reading detail" }));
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

it("returns from data quality to all buildings in the earliest reporting year", () => {
  render(<Dashboard />);
  fireEvent.change(screen.getByLabelText("Reporting year"), {
    target: { value: "2024" },
  });
  fireEvent.click(screen.getByRole("link", { name: "Data quality" }));
  expect(
    screen.getByRole("button", { name: "Incomplete data" }),
  ).toHaveAttribute("aria-pressed", "true");

  fireEvent.click(screen.getByRole("link", { name: "Buildings" }));
  expect(screen.getByRole("button", { name: "All buildings" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(screen.getByRole("link", { name: "Buildings" })).toHaveAttribute(
    "aria-current",
    "location",
  );

  fireEvent.click(screen.getByRole("link", { name: "Portfolio overview" }));
  expect(
    screen.getByRole("link", { name: "Portfolio overview" }),
  ).toHaveAttribute("aria-current", "location");
});

it("starts a fresh assistant chat when the reporting year changes", () => {
  render(<Dashboard />);
  fireEvent.change(screen.getByRole("textbox", { name: "Search buildings" }), {
    target: { value: "Cedar" },
  });
  fireEvent.change(screen.getByLabelText("CONTEXT"), {
    target: { value: "view" },
  });
  fireEvent.click(
    screen.getByRole("button", { name: "How reliable is this data?" }),
  );
  expect(
    screen.getByText("Synthetic data · 2025 · Current table · 1 building", {
      selector: ".ai-answer-context",
    }),
  ).toBeInTheDocument();
  expect(
    screen.getByText(
      "1 of 1 buildings have incomplete annual comparisons for 2025.",
    ),
  ).toBeInTheDocument();

  fireEvent.change(screen.getByLabelText("Reporting year"), {
    target: { value: "2024" },
  });
  expect(
    screen.queryByText("Synthetic data · 2025 · Current table · 1 building", {
      selector: ".ai-answer-context",
    }),
  ).not.toBeInTheDocument();
  expect(
    screen.getByText("Synthetic data · 2024 · Entire portfolio", {
      selector: ".ai-answer-context",
    }),
  ).toBeInTheDocument();
});

it("uses available monthly readings from the filtered assistant scope", () => {
  render(<Dashboard />);
  fireEvent.change(screen.getByRole("textbox", { name: "Search buildings" }), {
    target: { value: "Cedar" },
  });
  fireEvent.change(screen.getByLabelText("CONTEXT"), {
    target: { value: "view" },
  });
  fireEvent.click(
    screen.getByRole("button", {
      name: "What are the monthly highs and lows?",
    }),
  );
  expect(
    screen.getByText(
      "11 of 12 months in 2025 have a reading for every building in this scope.",
    ),
  ).toBeInTheDocument();
  expect(
    screen
      .getAllByRole("button", { name: "Open evidence for Cedar Market" })
      .at(-1),
  ).toBeInTheDocument();
});

it("sends prior turns only when the building scope matches", async () => {
  const fetchMock = vi.fn().mockImplementation(() =>
    Promise.resolve(
      Response.json({
        title: "Comparison answer",
        text: "The first building increased.",
        points: [],
        caveat: "",
        buildingIds: [],
      }),
    ),
  );
  vi.stubGlobal("fetch", fetchMock);
  render(<Dashboard />);
  const draft = screen.getByRole("textbox", {
    name: "Ask about your electricity data",
  });
  const submit = (question: string) => {
    fireEvent.change(draft, { target: { value: question } });
    fireEvent.click(screen.getByRole("button", { name: "Send question" }));
  };
  fireEvent.click(
    screen.getByRole("button", { name: "Which buildings need attention?" }),
  );
  submit("What about the second building?");
  await screen.findByText("The first building increased.");
  expect(JSON.parse(fetchMock.mock.calls[0][1].body).history[0].question).toBe(
    "Which buildings need attention?",
  );

  fireEvent.change(screen.getByLabelText("CONTEXT"), {
    target: { value: "building" },
  });
  submit("How much electricity did it use?");
  expect(JSON.parse(fetchMock.mock.calls[1][1].body).history).toEqual([]);
  expect(
    await screen.findByText("How much electricity did it use?"),
  ).toBeInTheDocument();
});

it("retries a failed question and cancels the in-flight retry", async () => {
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json(
        { error: "The model took too long to answer." },
        { status: 504 },
      ),
    )
    .mockImplementationOnce(() => new Promise(() => {}));
  vi.stubGlobal("fetch", fetchMock);
  render(<Dashboard />);
  fireEvent.change(
    screen.getByRole("textbox", { name: "Ask about your electricity data" }),
    {
      target: { value: "Compare the annual totals" },
    },
  );
  fireEvent.click(screen.getByRole("button", { name: "Send question" }));
  fireEvent.click(
    await screen.findByRole("button", { name: "Retry question" }),
  );
  expect(fetchMock.mock.calls[1][1].body).toBe(fetchMock.mock.calls[0][1].body);
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(fetchMock.mock.calls[1][1].signal.aborted).toBe(true);
  expect(screen.getByRole("button", { name: "Send question" })).toBeEnabled();
});
