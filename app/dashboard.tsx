"use client";
import { createPortal } from "react-dom";
import { useEffect, useRef, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { buildings as syntheticBuildings } from "../lib/data";
import { months } from "../lib/energy";
import {
  analyzeBuilding,
  summarizePortfolio,
  increased,
  hasGap,
  zeroBaseline,
  eligible,
  formatChange,
} from "../lib/portfolio";
import type { ApiDataset } from "../lib/api-data";
import { Button, Select } from "./ui";
import "./make-dashboard.css";
import "./make-appearance.css";
import ThemeControl from "./theme-control";
import WattAssistant, { Spark, type Scope } from "./watt-assistant";
type Filter = "all" | "usage" | "gaps";
const number = (n: number | null) =>
  n === null ? "Unavailable" : n.toLocaleString("en-CA");
type IconName =
  | "grid"
  | "building"
  | "bolt"
  | "arrow"
  | "up"
  | "down"
  | "info"
  | "close"
  | "search"
  | "chevron"
  | "check"
  | "gap"
  | "help";
type IconProps = {
  name: IconName;
  size?: number;
};

function Icon({ name, size = 18 }: IconProps) {
  const paths: Record<IconName, React.ReactNode> = {
    grid: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
        <rect x="14" y="14" width="7" height="7" rx="1" />
      </>
    ),
    building: (
      <>
        <path d="M5 21V4a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v17M3 21h18M9 21v-4h6v4M9 7h1m4 0h1M9 11h1m4 0h1" />
      </>
    ),
    bolt: <path d="m13 2-9 12h7l-1 8 10-13h-7l1-7Z" />,
    arrow: <path d="M4 12h16m-6-6 6 6-6 6" />,
    up: <path d="M5 16 16 5M6 5h10v10" />,
    down: <path d="m5 8 11 11M6 19h10V9" />,
    info: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 11v6m0-10v.2" />
      </>
    ),
    close: <path d="m6 6 12 12M6 18 18 6" />,
    search: (
      <>
        <circle cx="10.5" cy="10.5" r="6.5" />
        <path d="m16 16 5 5" />
      </>
    ),
    chevron: <path d="m9 5 7 7-7 7" />,
    check: <path d="m5 12 4 4L19 6" />,
    gap: (
      <>
        <path d="m10.3 4-8 14a1.3 1.3 0 0 0 1.1 2h17.2a1.3 1.3 0 0 0 1.1-2l-8-14a2 2 0 0 0-3.4 0Z" />
        <path d="M12 9v4m0 3v.2" />
      </>
    ),
    help: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M9.5 9a2.5 2.5 0 1 1 4 2c-1 .6-1.5 1-1.5 2m0 3v.1" />
      </>
    ),
  };
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}

export default function Dashboard({
  initialSource = "synthetic",
}: {
  initialSource?: "api" | "synthetic";
}) {
  const [year, setYear] = useState(initialSource === "api" ? 2017 : 2025),
    [filter, setFilter] = useState<Filter>("all"),
    [sort, setSort] = useState("name"),
    [selectedId, setSelectedId] = useState<string | null>(
      initialSource === "api" ? null : "building-1",
    );
  const [source, setSource] = useState(initialSource);
  const [remote, setRemote] = useState<ApiDataset | null>(null);
  const [loading, setLoading] = useState(initialSource === "api");
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    if (source !== "api") return;
    const controller = new AbortController();
    async function fetchRemote() {
      try {
        const response = await fetch("/api/buildings", {
          signal: controller.signal,
        });
        if (!response.ok)
          throw new Error(
            "Could not load the public electricity dataset. Please retry or switch to synthetic data.",
          );
        const data: ApiDataset = await response.json();
        if (
          !Array.isArray(data.buildings) ||
          !data.buildings.length ||
          !data.fetchedAt
        )
          throw new Error("Unexpected dataset response. Please retry.");
        if (controller.signal.aborted) return;
        setRemote(data);
        setSelectedId(data.buildings[0].id);
      } catch (cause) {
        if (!controller.signal.aborted)
          setError(
            cause instanceof Error ? cause.message : "Could not load data.",
          );
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void fetchRemote();
    return () => controller.abort();
  }, [source, refresh]);
  function loadRemote() {
    setLoading(true);
    setError("");
    setRemote(null);
    setSelectedId(null);
    setRefresh((value) => value + 1);
  }
  function changeSource(value: string) {
    const nextSource = value === "api" ? "api" : "synthetic";
    const url = new URL(window.location.href);
    url.searchParams.set("source", nextSource);
    window.history.replaceState(window.history.state, "", url);
    setAssistantRequest(null);
    setSource(nextSource);
    setSearch("");
    setFilter("all");
    setYear(value === "api" ? 2017 : 2025);
    setSelectedId(value === "api" ? null : "building-1");
    setError("");
    setLoading(nextSource === "api");
    setRemote(null);
  }
  const dataset =
    source === "synthetic" ? syntheticBuildings : (remote?.buildings ?? []);
  const [railView, setRailView] = useState<
    "overview" | "buildings" | "quality"
  >("overview");
  const [search, setSearch] = useState("");
  const [buildingOpen, setBuildingOpen] = useState(false);
  const buildingDialogRef = useRef<HTMLElement>(null);
  const [showHelp, setShowHelp] = useState(false);
  const [panelTab, setPanelTab] = useState<"overview" | "readings">("overview");
  const dialogRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!showHelp && !buildingOpen) return;
    const activeDialog = showHelp ? dialogRef : buildingDialogRef;
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    activeDialog.current?.querySelector<HTMLElement>("button")?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (showHelp) setShowHelp(false);
        else setBuildingOpen(false);
      }
      if (event.key === "Tab") {
        const buttons = activeDialog.current?.querySelectorAll<HTMLElement>(
          'button:not(:disabled), a[href], input, select, textarea, [tabindex="0"]',
        );
        if (!buttons?.length) return;
        const first = buttons[0];
        const last = buttons[buttons.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
      previousFocus?.focus();
    };
  }, [showHelp, buildingOpen]);
  const buildings = dataset.map((building) => analyzeBuilding(building, year));
  const {
    completeBuildings,
    annualTotal,
    usageBuildings,
    gapBuildings,
    zeroBaselines,
    validComparisons,
  } = summarizePortfolio(buildings);
  const usageCount = usageBuildings.length;
  const gapCount = gapBuildings.length;
  const baseline = zeroBaselines[0];
  const filtered = buildings
    .filter(
      (b) =>
        (filter === "all" || (filter === "usage" ? increased(b) : hasGap(b))) &&
        `${b.name} ${b.type}`.toLowerCase().includes(search.toLowerCase()),
    )
    .sort((a, b) =>
      sort === "name"
        ? a.name.localeCompare(b.name)
        : (b.change ?? -Infinity) - (a.change ?? -Infinity),
    );
  const selected = filtered.find((b) => b.id === selectedId) ?? null;
  const [assistantRequest, setAssistantRequest] = useState<{
    question: string;
    scope: Scope;
    key: number;
  } | null>(null);
  const contextPanel = useRef<HTMLDivElement>(null);
  function openAssistant(question?: string, scope: Scope = "portfolio") {
    if (question)
      setAssistantRequest((previous) => ({
        question,
        scope,
        key: (previous?.key ?? 0) + 1,
      }));
    setBuildingOpen(false);
    requestAnimationFrame(() => {
      contextPanel.current?.scrollIntoView({ block: "nearest" });
      contextPanel.current?.focus({ preventScroll: true });
    });
  }
  const selectBuilding = (b: (typeof buildings)[number]) => {
    if (!filtered.some((row) => row.id === b.id)) {
      setFilter("all");
      setSearch("");
    }
    setSelectedId(b.id);
    setPanelTab("overview");
    setBuildingOpen(true);
  };
  return (
    <div className="app-shell">
      <aside className="nav-rail" aria-label="Main navigation">
        <a className="brand-mark" href="#" aria-label="WattScope home">
          <Icon name="bolt" size={24} />
        </a>
        <div className="rail-links">
          {(
            [
              ["overview", "Portfolio overview", "grid", "#portfolio-overview"],
              ["buildings", "Buildings", "building", "#buildings"],
              ["quality", "Data quality", "gap", "#buildings"],
            ] as const
          ).map(([view, label, iconName, href]) => (
            <a
              key={view}
              className={
                railView === view ? "rail-button active" : "rail-button"
              }
              href={href}
              title={label}
              aria-label={label}
              aria-current={railView === view ? "location" : undefined}
              onClick={() => {
                setRailView(view);
                setFilter(view === "quality" ? "gaps" : "all");
                setSearch("");
              }}
            >
              <Icon name={iconName} size={21} />
            </a>
          ))}
        </div>
        <div className="rail-bottom">
          <button
            className="rail-button"
            title="About this data"
            aria-label="About this data"
            onClick={() => setShowHelp(true)}
          >
            <Icon name="help" size={21} />
          </button>
          <div className="avatar" title="Portfolio manager">
            AM
          </div>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <a href="#" className="wordmark">
            WattScope
            <span className="wordmark-dot" />
          </a>
          <div className="topbar-divider" />
          <span className="workspace-label">Portfolio workspace</span>
          <Button className="ask-topbar" onClick={() => openAssistant()}>
            <Spark size={15} /> Ask Wattscope <span>AI</span>
          </Button>
          <span className="demo-label">
            <span />{" "}
            {source === "synthetic"
              ? "DEMO ENVIRONMENT"
              : "PUBLIC HISTORICAL DATA"}
          </span>
          <ThemeControl />
        </header>
        <main>
          <section
            className="overview"
            id="portfolio-overview"
            aria-labelledby="page-title"
          >
            <div className="page-heading">
              <div>
                <div className="eyebrow">YOUR PORTFOLIO, IN PERSPECTIVE</div>
                <h1 id="page-title">Electricity dashboard</h1>
                <p>Spot a signal. Explore the readings behind it.</p>
              </div>
              <div className="reporting-period source-settings">
                {" "}
                <label>
                  Data source
                  <Select
                    value={source}
                    onChange={(e) => changeSource(e.target.value)}
                  >
                    <option value="synthetic">Synthetic data</option>
                    <option value="api">API data · BDG2</option>
                  </Select>
                </label>
                <label>
                  Reporting year
                  <Select
                    value={year}
                    onChange={(e) => {
                      setAssistantRequest(null);
                      setYear(Number(e.target.value));
                    }}
                  >
                    {(source === "synthetic" ? [2025, 2024] : [2017, 2016]).map(
                      (value) => (
                        <option key={value}>{value}</option>
                      ),
                    )}
                  </Select>
                </label>
              </div>
            </div>
            <div className="synthetic-notice">
              <span>
                <Icon name="info" size={13} />{" "}
                {source === "synthetic"
                  ? "Synthetic dataset"
                  : "Public historical dataset"}
              </span>{" "}
              {source === "synthetic" ? (
                "Fictional buildings and readings for demonstration only."
              ) : (
                <>
                  BDG2 · Miller et al. (2020) · 2016–2017 · anonymized office
                  and retail buildings. Hourly kWh summed monthly; any missing
                  or invalid hour makes a month unavailable.
                  <a href="https://github.com/buds-lab/building-data-genome-project-2">
                    Source and attribution
                  </a>{" "}
                  ·
                  <a href="/data/BDG2-LICENSE.txt">
                    Source licence (Attribution-ShareAlike)
                  </a>
                  {remote && (
                    <small>
                      Retrieved{" "}
                      {new Date(remote.fetchedAt).toLocaleString("en-CA")} ·
                      cached up to 24 hours
                    </small>
                  )}
                </>
              )}
            </div>
            {source === "api" && (
              <div className="synthetic-notice">
                {loading ? (
                  <p role="status">
                    Loading historical readings… The first download can take up
                    to two minutes.
                  </p>
                ) : error ? (
                  <p role="alert">{error}</p>
                ) : (
                  <p role="status">
                    {remote?.buildings.length ?? 0} buildings loaded from the
                    public dataset.
                  </p>
                )}
                <Button disabled={loading} onClick={() => void loadRemote()}>
                  {error ? "Retry API data" : "Fetch API data"}
                </Button>
              </div>
            )}

            <div className="portfolio-heading">
              <span>
                <Icon name="building" size={15} /> Commercial property portfolio
              </span>
              <span>January – December {year}</span>
            </div>
            <div className="health-summary">
              <div className="metric metric-total">
                <div className="metric-label">
                  Available annual electricity <Icon name="bolt" size={14} />
                </div>
                <div className="metric-value">
                  {number(annualTotal)}
                  <span>kWh</span>
                </div>
                <div className="metric-foot">
                  {completeBuildings.length} of {buildings.length} complete
                  annual totals · not whole-portfolio use
                </div>
                <button
                  className="source-reconciliation"
                  onClick={() => setShowHelp(true)}
                >
                  About available totals
                  <Icon name="info" size={11} />
                </button>
              </div>
              <div className="metric">
                <div className="metric-label">Buildings in view</div>
                <div className="metric-value">
                  {buildings.length}
                  <span className="metric-description">buildings</span>
                </div>
                <div className="metric-foot">
                  Across {new Set(buildings.map((b) => b.type)).size} property
                  types
                </div>
              </div>
              <div className="metric">
                <div className="metric-label">
                  <span className="tiny-dot amber" />
                  Investigate usage
                </div>
                <div className="metric-value">
                  {usageCount}
                  <span className="metric-description">buildings</span>
                </div>
                <div className="metric-foot">
                  Valid year-over-year increases
                </div>
              </div>
              <div className="metric">
                <div className="metric-label">
                  <span className="tiny-dot slate" />
                  Resolve data gaps
                </div>
                <div className="metric-value">
                  {gapCount}
                  <span className="metric-description">buildings</span>
                </div>
                <div className="metric-foot">Incomplete annual comparisons</div>
              </div>
            </div>
          </section>
          <section
            className="ai-brief-banner"
            aria-label="Portfolio AI summary"
          >
            <div className="brief-symbol">
              <Spark size={23} />
            </div>
            <div className="brief-copy">
              <div className="brief-eyebrow">
                LESS DIGGING. MORE UNDERSTANDING.<span>WATTSCOPE AI</span>
              </div>
              <h2>Your portfolio has a story. Let’s unpack it.</h2>
              <p>
                <strong>{usageCount} usage increases</strong> to investigate.{" "}
                <strong>{gapCount} data gaps</strong> to resolve. Ask a question
                and find your next step.
              </p>
            </div>
            <Button
              onClick={() =>
                openAssistant("Summarize my electricity portfolio")
              }
            >
              <Spark size={15} /> Get the big picture{" "}
              <Icon name="arrow" size={16} />
            </Button>
          </section>
          <div className="content-layout">
            <div className="portfolio-content">
              <section
                className="attention-section"
                aria-labelledby="attention-title"
              >
                <div className="section-heading">
                  <h2 id="attention-title">Where to look next</h2>
                  <span>
                    {validComparisons} valid comparisons ·{" "}
                    {zeroBaselines.length} zero baseline
                  </span>
                </div>
                <div className="attention-queues">
                  <div className="queue usage-queue">
                    <div className="queue-top">
                      <span className="queue-icon">
                        <Icon name="up" />
                      </span>
                      <span className="queue-count">01 / USAGE</span>
                    </div>
                    <div className="queue-title">
                      <h3>Investigate usage</h3>
                      <span>{usageCount}</span>
                    </div>
                    <p>
                      Complete-year increases vs {year - 1}. A signal, not a
                      verdict.
                    </p>
                    <div className="queue-list">
                      {usageBuildings.map((b) => (
                        <button
                          key={b.id}
                          className={`queue-building compact ${
                            selected?.id === b.id ? "queue-selected" : ""
                          }`}
                          onClick={() => selectBuilding(b)}
                        >
                          <span>
                            {b.name}
                            {selected?.id === b.id && <em>OPEN</em>}
                          </span>
                          <strong>
                            {formatChange(b)}
                            <Icon name="chevron" size={14} />
                          </strong>
                        </button>
                      ))}
                    </div>
                    <button
                      className="queue-link"
                      onClick={() => setFilter("usage")}
                    >
                      View all {usageCount} buildings{" "}
                      <Icon name="arrow" size={15} />
                    </button>
                  </div>
                  <div className="queue data-queue">
                    <div className="queue-top">
                      <span className="queue-icon">
                        <Icon name="gap" />
                      </span>
                      <span className="queue-count">02 / DATA QUALITY</span>
                    </div>
                    <div className="queue-title">
                      <h3>Resolve data gaps</h3>
                      <span>{gapCount}</span>
                    </div>
                    <p>Current-year coverage is not comparison eligibility.</p>
                    <div className="queue-list">
                      {gapBuildings.map((b) => (
                        <button
                          key={b.id}
                          className={`queue-building gap-row ${
                            selected?.id === b.id ? "queue-selected" : ""
                          }`}
                          onClick={() => selectBuilding(b)}
                        >
                          <span>
                            {b.name}
                            <small>
                              {b.coverage}/12 in {year} ·{" "}
                              {b.coverage < 12
                                ? "annual total unavailable"
                                : "prior-year coverage unconfirmed"}
                            </small>
                          </span>
                          <Icon name="chevron" size={14} />
                        </button>
                      ))}
                    </div>
                    <p className="gap-month-note">
                      Select a building to review its reading gaps.
                    </p>
                    <button
                      className="queue-link"
                      onClick={() => setFilter("gaps")}
                    >
                      View all {gapCount} buildings{" "}
                      <Icon name="arrow" size={15} />
                    </button>
                  </div>
                </div>
                {baseline && (
                  <button
                    className="baseline-notice"
                    onClick={() => selectBuilding(baseline)}
                  >
                    <Icon name="info" size={14} />
                    <span>
                      <strong>
                        {baseline.name}: zero previous-year baseline.
                      </strong>{" "}
                      Percentage change is unavailable.
                    </span>
                    <Icon name="chevron" size={13} />
                  </button>
                )}
              </section>
              <section
                className="buildings-section"
                id="buildings"
                aria-labelledby="buildings-title"
              >
                <div className="section-heading building-heading">
                  <div>
                    <h2 id="buildings-title">
                      Your buildings{" "}
                      <span className="heading-count">{buildings.length}</span>
                    </h2>
                    <p>The detail behind your portfolio.</p>
                  </div>
                  <Button
                    className="ask-table"
                    onClick={() => openAssistant("Summarize this view", "view")}
                  >
                    <Spark size={14} /> Ask about this table
                  </Button>
                  <div className="building-table-controls">
                    <label className="search-field">
                      <Icon name="search" size={16} />
                      <input
                        aria-label="Search buildings"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Find a building"
                      />
                      {search && (
                        <button
                          aria-label="Clear search"
                          onClick={() => setSearch("")}
                        >
                          <Icon name="close" size={13} />
                        </button>
                      )}
                    </label>
                    <label className="sort-control">
                      Sort by{" "}
                      <Select
                        value={sort}
                        onChange={(e) => setSort(e.target.value)}
                      >
                        <option value="name">Building name</option>
                        <option value="change">YoY change</option>
                      </Select>
                    </label>
                  </div>
                </div>
                <div className="table-tabs" aria-label="Filter buildings">
                  {(
                    [
                      ["all", "All buildings", buildings.length],
                      ["usage", "Usage increases", usageCount],
                      ["gaps", "Incomplete data", gapCount],
                    ] as const
                  ).map(([key, label, count]) => (
                    <button
                      key={key}
                      className={filter === key ? "selected" : ""}
                      aria-label={label}
                      aria-pressed={filter === key}
                      onClick={() => setFilter(key)}
                    >
                      {label}
                      <span>{count}</span>
                    </button>
                  ))}
                </div>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Building</th>
                        <th className="numeric">
                          {year} electricity<small>kWh</small>
                        </th>
                        <th className="numeric">YoY change</th>
                        <th>{year} coverage</th>
                        <th>Status</th>
                        <th className="row-arrow" />
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.map((b) => (
                        <tr
                          key={b.id}
                          className={
                            selected?.id === b.id ? "selected-row" : ""
                          }
                          onClick={() => selectBuilding(b)}
                        >
                          <td>
                            <button
                              className="building-name"
                              onClick={(e) => {
                                e.stopPropagation();
                                selectBuilding(b);
                              }}
                            >
                              {b.name}
                            </button>
                            <span className="property-type">{b.type}</span>
                          </td>
                          <td className="numeric consumption">
                            {b.coverage === 12 ? (
                              number(b.total)
                            ) : (
                              <>
                                <span className="unavailable">Unavailable</span>
                              </>
                            )}
                          </td>
                          <td
                            className={`numeric change ${
                              increased(b) ? "increase" : ""
                            }`}
                          >
                            {eligible(b) ? (
                              <span>
                                <Icon
                                  name={increased(b) ? "up" : "down"}
                                  size={12}
                                />
                                {formatChange(b)}
                              </span>
                            ) : (
                              <span className="incomplete">
                                {formatChange(b)}
                              </span>
                            )}
                          </td>
                          <td>
                            <span
                              className={`coverage ${
                                b.coverage < 12 ? "partial" : ""
                              }`}
                            >
                              <span className="coverage-bars">
                                {Array.from({ length: 12 }, (_, i) => (
                                  <i
                                    key={i}
                                    className={i < b.coverage ? "filled" : ""}
                                  />
                                ))}
                              </span>
                              {b.coverage}/12 months
                            </span>
                          </td>
                          <td>
                            <span
                              className={`status ${
                                increased(b)
                                  ? "status-usage"
                                  : hasGap(b)
                                    ? "status-gap"
                                    : zeroBaseline(b)
                                      ? "status-baseline"
                                      : "status-neutral"
                              }`}
                            >
                              <Icon
                                name={
                                  increased(b)
                                    ? "up"
                                    : hasGap(b)
                                      ? "gap"
                                      : zeroBaseline(b)
                                        ? "info"
                                        : "check"
                                }
                                size={12}
                              />
                              {increased(b)
                                ? "Investigate"
                                : hasGap(b)
                                  ? "Data gap"
                                  : zeroBaseline(b)
                                    ? "Zero baseline"
                                    : "No increase"}
                            </span>
                          </td>
                          <td className="row-arrow">
                            <Icon name="chevron" size={14} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {!filtered.length && (
                    <div className="empty-state">
                      No buildings match your search.
                      <button
                        onClick={() => {
                          setSearch("");
                          setFilter("all");
                        }}
                      >
                        Show all buildings
                      </button>
                    </div>
                  )}
                </div>
                <div className="table-footer">
                  <span>
                    Showing {filtered.length} of {buildings.length} buildings
                  </span>
                  <span>
                    Annual change: 12 months in both years and a nonzero
                    baseline.
                  </span>
                </div>
              </section>
            </div>
            <div className="context-panel" ref={contextPanel} tabIndex={-1}>
              <WattAssistant
                key={source + ":" + year}
                source={source}
                request={assistantRequest}
                portfolio={buildings}
                rows={filtered}
                selected={
                  buildings.find((building) => building.id === selectedId) ??
                  null
                }
                year={year}
                onSource={(reference) => {
                  const building = buildings.find((b) => b.id === reference.id);
                  if (building) selectBuilding(building);
                }}
              />
              {selected &&
                buildingOpen &&
                createPortal(
                  <div
                    className="modal-backdrop building-detail-backdrop"
                    onClick={(event) => {
                      if (event.target === event.currentTarget)
                        setBuildingOpen(false);
                    }}
                  >
                    <aside
                      ref={buildingDialogRef}
                      className="investigation-panel building-detail-dialog"
                      role="dialog"
                      aria-modal="true"
                      aria-labelledby="building-detail-title"
                    >
                      <div className="panel-eyebrow">
                        <span>
                          <span className="live-dot" /> BUILDING INVESTIGATION
                        </span>
                        <button
                          aria-label="Close investigation"
                          onClick={() => setBuildingOpen(false)}
                        >
                          <Icon name="close" size={18} />
                        </button>
                      </div>
                      <div className="panel-identity">
                        <div className="building-symbol">
                          <Icon name="building" size={25} />
                        </div>
                        <span>
                          {selected.type} · Reporting year {year}
                        </span>
                        <h2 id="building-detail-title">{selected.name}</h2>
                        <span
                          className={`status ${
                            increased(selected)
                              ? "status-usage"
                              : hasGap(selected)
                                ? "status-gap"
                                : zeroBaseline(selected)
                                  ? "status-baseline"
                                  : "status-neutral"
                          }`}
                        >
                          <Icon
                            name={
                              increased(selected)
                                ? "up"
                                : hasGap(selected)
                                  ? "gap"
                                  : zeroBaseline(selected)
                                    ? "info"
                                    : "check"
                            }
                            size={12}
                          />
                          {increased(selected)
                            ? "Usage investigation"
                            : hasGap(selected)
                              ? "Data gap"
                              : zeroBaseline(selected)
                                ? "Zero previous-year baseline"
                                : "No usage increase"}
                        </span>
                      </div>
                      <Button
                        className="ask-building"
                        onClick={() =>
                          openAssistant(
                            "Summarize " + selected.name,
                            "building",
                          )
                        }
                      >
                        <Spark size={15} /> Explain this building{" "}
                        <Icon name="arrow" size={16} />
                      </Button>
                      <div className="panel-tabs">
                        <button
                          className={panelTab === "overview" ? "active" : ""}
                          aria-pressed={panelTab === "overview"}
                          onClick={() => setPanelTab("overview")}
                        >
                          Overview
                        </button>
                        <button
                          className={panelTab === "readings" ? "active" : ""}

                          aria-pressed={panelTab === "readings"}
                          onClick={() => setPanelTab("readings")}
                        >
                          Reading detail
                        </button>
                      </div>
                      {panelTab === "overview" ? (
                        <>
                          <div className="panel-consumption">
                            <span className="metric-label">
                              {year}{" "}
                              {selected.coverage === 12
                                ? "annual electricity"
                                : "annual electricity · incomplete coverage"}
                            </span>
                            <div>
                              {number(selected.total)}{" "}
                              {selected.total !== null && <span>kWh</span>}
                            </div>
                            {eligible(selected) ? (
                              <p
                                className={
                                  increased(selected) ? "increase" : ""
                                }
                              >
                                <Icon
                                  name={increased(selected) ? "up" : "down"}
                                  size={14}
                                />
                                <strong>{formatChange(selected)}</strong>
                                <span>vs the complete {year - 1} year</span>
                              </p>
                            ) : (
                              <p className="incomplete">
                                {zeroBaseline(selected)
                                  ? "Zero previous-year baseline · percentage unavailable"
                                  : "Comparison incomplete"}
                              </p>
                            )}
                          </div>
                          <section className="trend-section">
                            <h3>Monthly electricity</h3>
                            <p>
                              {year} vs {year - 1} · kWh
                            </p>
                            <div className="make-chart">
                              {" "}
                              <ResponsiveContainer width="100%" height="100%">
                                <AreaChart
                                  data={months.map((month, i) => ({
                                    month,
                                    current: selected.current.values[i],
                                    previous: selected.prior.values[i],
                                  }))}
                                >
                                  <CartesianGrid
                                    stroke="#e8ebe7"
                                    strokeDasharray="3 4"
                                    vertical={false}
                                  />
                                  <XAxis
                                    interval={1}
                                    tick={{ fill: "#75816e", fontSize: 10 }}
                                    dataKey="month"
                                    tickLine={false}
                                    axisLine={false}
                                  />
                                  <YAxis
                                    width={37}
                                    tick={{ fontSize: 10, fill: "#75816e" }}
                                    axisLine={false}
                                    tickLine={false}
                                    tickFormatter={(value) =>
                                      value === 0 ? "0" : value / 1000 + "k"
                                    }
                                  />
                                  <Tooltip
                                    contentStyle={{
                                      background: "var(--surface)",
                                      borderColor: "var(--border)",
                                      color: "var(--text)",
                                    }}
                                    labelStyle={{ color: "var(--text)" }}
                                    formatter={(value) =>
                                      `${number(Number(value))} kWh`
                                    }
                                  />
                                  <Area
                                    name={String(year - 1)}
                                    dataKey="previous"
                                    stroke="var(--portfolio-trend-previous)"
                                    strokeDasharray="4 4"
                                    fill="transparent"
                                    fillOpacity={0}
                                    strokeWidth={2}
                                    isAnimationActive={false}
                                    dot={false}
                                    connectNulls={false}
                                  />
                                  <Area
                                    name={String(year)}
                                    dataKey="current"
                                    stroke="var(--portfolio-trend-current)"
                                    fill="var(--portfolio-trend-fill)"
                                    fillOpacity={1}
                                    strokeWidth={2}
                                    isAnimationActive={false}
                                    dot={false}
                                    connectNulls={false}
                                  />
                                </AreaChart>
                              </ResponsiveContainer>
                            </div>
                            <div className="chart-legend">
                              <span>
                                <i className="legend-current" />
                                {year}
                              </span>
                              <span>
                                <i className="legend-previous" />
                                {year - 1}
                              </span>
                            </div>
                          </section>
                          <section className="coverage-section">
                            <h3>Confidence in the comparison</h3>
                            <div>
                              <span>{year} reading coverage</span>
                              <strong>
                                <Icon
                                  name={
                                    selected.coverage === 12 ? "check" : "gap"
                                  }
                                  size={14}
                                />
                                {selected.coverage} / 12 months
                              </strong>
                            </div>
                            <div>
                              <span>{year - 1} reading coverage</span>
                              <strong>
                                {selected.priorCoverage === 12 ? (
                                  <>
                                    <Icon name="check" size={14} />
                                    12 / 12 months
                                  </>
                                ) : (
                                  selected.priorCoverage + " / 12 months"
                                )}
                              </strong>
                            </div>
                            <div>
                              <span>Annual comparison</span>
                              <strong
                                className={
                                  eligible(selected) ? "eligible" : "incomplete"
                                }
                              >
                                {eligible(selected)
                                  ? "Eligible"
                                  : zeroBaseline(selected)
                                    ? "Zero baseline"
                                    : "Incomplete"}
                              </strong>
                            </div>
                          </section>
                          <div className="explanation">
                            <h3>
                              {increased(selected)
                                ? "Why this building is flagged"
                                : "What the data tells us"}
                            </h3>
                            <p>
                              {increased(selected)
                                ? "Recorded annual use increased. Investigate the circumstances behind the change."
                                : hasGap(selected)
                                  ? "Available readings do not support an annual comparison."
                                  : zeroBaseline(selected)
                                    ? "The prior annual total is zero, so a percentage change is undefined."
                                    : "This building has a complete comparison and no usage increase."}
                            </p>
                          </div>
                          {[selected.current, selected.prior].map(
                            (period, i) =>
                              period.issues.length > 0 && (
                                <p className="reading-issue" key={i}>
                                  {year - i}: {period.issues.join("; ")}.
                                </p>
                              ),
                          )}
                        </>
                      ) : (
                        <section className="readings-detail">
                          <h3>Monthly readings</h3>
                          <table>
                            <thead>
                              <tr>
                                <th>Month</th>
                                <th className="numeric">{year} · kWh</th>
                                <th className="numeric">{year - 1} · kWh</th>
                              </tr>
                            </thead>
                            <tbody>
                              {months.map((month, i) => (
                                <tr key={month}>
                                  <td>{month}</td>
                                  <td className="numeric">
                                    {selected.current.values[i] === null
                                      ? "Missing / invalid"
                                      : number(selected.current.values[i])}
                                  </td>
                                  <td className="numeric">
                                    {selected.prior.values[i] === null
                                      ? "Missing / invalid"
                                      : number(selected.prior.values[i])}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </section>
                      )}
                      <div className="panel-bottom">
                        <Icon name="info" size={14} />
                        Understand here. Follow up with your team.
                      </div>
                    </aside>
                  </div>,
                  document.body,
                )}
            </div>
          </div>
          {!selected && (
            <p className="selection-hint">
              Select a visible building to investigate its electricity readings.
            </p>
          )}
          <footer className="page-footer">
            <span>
              <Icon name="info" size={14} />
              <strong>
                {source === "synthetic"
                  ? "Synthetic demonstration data."
                  : "BDG2 historical measurements."}
              </strong>{" "}
              Annual figures are calculated from complete monthly readings.
            </span>
            <button onClick={() => setShowHelp(true)}>
              About this data <Icon name="arrow" size={13} />
            </button>
          </footer>
        </main>
      </div>
      {showHelp && (
        <div className="modal-backdrop" onClick={() => setShowHelp(false)}>
          <section
            ref={dialogRef}
            className="data-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="data-title"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="modal-close"
              autoFocus
              onClick={() => setShowHelp(false)}
              aria-label="Close data information"
            >
              <Icon name="close" />
            </button>
            <div className="eyebrow">A NOTE ON THE NUMBERS</div>
            <h2 id="data-title">Clarity includes the caveats.</h2>
            <p>
              {source === "synthetic"
                ? "The portfolio uses fictional buildings and generated readings for demonstration."
                : "The portfolio uses historical Building Data Genome 2 readings."}
            </p>
            <h3>How to read this dashboard</h3>
            <ul>
              <li>
                The available annual total is{" "}
                <strong>{number(annualTotal)} kWh</strong>, across{" "}
                {completeBuildings.length} complete annual totals.
              </li>
              <li>
                Annual comparisons require complete years and a nonzero
                baseline.
              </li>
              <li>
                Missing readings are excluded from annual totals. An increase is
                a signal to investigate.
              </li>
            </ul>
            <button
              className="primary-button"
              onClick={() => setShowHelp(false)}
            >
              Back to the portfolio <Icon name="arrow" size={16} />
            </button>
          </section>
        </div>
      )}
    </div>
  );
}
