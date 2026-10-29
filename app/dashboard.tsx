"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  LayoutGrid,
  Building2,
  Zap,
  ChartNoAxesColumnIncreasing,
  TriangleAlert,
  Info,
  CircleCheck,
  TrendingUp,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { buildings } from "../lib/data";
import { analyze, months } from "../lib/energy";
import type { ApiDataset } from "../lib/api-data";
import s from "./page.module.css";
import ThemeControl from "./theme-control";
import { Button, Select, GlassPanel, MetricCard, Badge, TableRow } from "./ui";
const number = (v: number | null) =>
  v === null ? "Unavailable" : v.toLocaleString("en-CA");
const percent = (v: number | null) =>
  v === null ? "Unavailable" : `${v > 0 ? "+" : ""}${v.toFixed(1)}%`;
export default function Dashboard({
  initialSource = "synthetic",
}: {
  initialSource?: "api" | "synthetic";
}) {
  const [year, setYear] = useState(initialSource === "api" ? 2017 : 2025),
    [filter, setFilter] = useState("all"),
    [sort, setSort] = useState("name"),
    [selected, setSelected] = useState<string | null>(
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
        setSelected(data.buildings[0].id);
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
    setSelected(null);
    setRefresh((value) => value + 1);
  }
  function changeSource(value: string) {
    const nextSource = value === "api" ? "api" : "synthetic";
    const url = new URL(window.location.href);
    url.searchParams.set("source", nextSource);
    window.history.replaceState(window.history.state, "", url);
    setSource(nextSource);
    setFilter("all");
    setYear(value === "api" ? 2017 : 2025);
    setSelected(value === "api" ? null : "building-1");
    setError("");
    setLoading(nextSource === "api");
    setRemote(null);
  }
  const dataset =
    source === "synthetic" ? buildings : (remote?.buildings ?? []);
  const rows = dataset
    .map((building) => ({ building, ...analyze(building, year) }))
    .filter(
      (r) =>
        filter === "all" ||
        (filter === "increased" ? r.increased : r.incomplete),
    )
    .sort((a, b) =>
      sort === "name"
        ? a.building.name.localeCompare(b.building.name)
        : (b.change ?? -Infinity) - (a.change ?? -Infinity),
    );
  const active = rows.find((r) => r.building.id === selected);
  const total = rows.reduce((sum, r) => sum + (r.current.total ?? 0), 0);
  return (
    <div className={s.shell}>
      <aside className={s.sidebar}>
        <Link className={s.brand} href="/">
          <Activity aria-hidden="true" /> <span>WattScope</span>
        </Link>
        <ThemeControl />
        <p className={s.eyebrow}>WORKSPACE</p>
        <div className={s.nav}>
          <LayoutGrid aria-hidden="true" /> Portfolio overview
        </div>
        <div className={s.sidebarNote}>
          A clearer view of
          <br />
          your electricity data.
          <p>
            {source === "synthetic"
              ? "Synthetic portfolio · Demo"
              : "Public historical data · BDG2"}
          </p>
        </div>
      </aside>
      <main className={s.main}>
        <header className={s.header}>
          <div>
            <p className={s.eyebrow}>PORTFOLIO / OVERVIEW</p>
            <h1>Electricity dashboard</h1>
            <p className={s.muted}>
              Spot a signal. Explore the readings behind it.
            </p>
          </div>
          <div className={s.sourceControls}>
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
                onChange={(e) => setYear(Number(e.target.value))}
              >
                {(source === "synthetic" ? [2025, 2024] : [2017, 2016]).map(
                  (value) => (
                    <option key={value}>{value}</option>
                  ),
                )}
              </Select>
            </label>
          </div>
        </header>
        <div className={s.notice}>
          <span>
            <Info aria-hidden="true" />{" "}
            {source === "synthetic"
              ? "Synthetic dataset"
              : "Public historical dataset"}
          </span>{" "}
          {source === "synthetic" ? (
            "Fictional buildings and readings for demonstration only."
          ) : (
            <>
              BDG2 · Miller et al. (2020) · 2016–2017 · anonymized office and
              retail buildings. Hourly kWh summed monthly; any missing or
              invalid hour makes a month unavailable.
              <a href="https://github.com/buds-lab/building-data-genome-project-2">
                Source and attribution
              </a>{" "}
              ·
              <a href="/data/BDG2-LICENSE.txt">
                Source licence (Attribution-ShareAlike)
              </a>
              {remote && (
                <small>
                  Retrieved {new Date(remote.fetchedAt).toLocaleString("en-CA")}{" "}
                  · cached up to 24 hours
                </small>
              )}
            </>
          )}
        </div>
        {source === "api" && (
          <div className={s.notice}>
            {loading ? (
              <p role="status">
                Loading historical readings… The first download can take up to
                two minutes.
              </p>
            ) : error ? (
              <p role="alert">{error}</p>
            ) : (
              <p role="status">
                {remote?.buildings.length ?? 0} buildings loaded from the public
                dataset.
              </p>
            )}
            <Button disabled={loading} onClick={() => void loadRemote()}>
              {error ? "Retry API data" : "Fetch API data"}
            </Button>
          </div>
        )}
        <section className={s.metrics} aria-label="Filtered portfolio summary">
          {[
            ["Buildings in view", rows.length, "Commercial properties"],
            [
              "Electricity recorded",
              `${number(total)} kWh`,
              "Sum of available annual totals",
            ],
            [
              "Usage increased",
              rows.filter((r) => r.increased).length,
              "Compared with the previous year",
            ],
            [
              "Incomplete comparisons",
              rows.filter((r) => r.incomplete).length,
              "One or both years need readings",
            ],
          ].map(([label, value, note], index) => (
            <MetricCard
              key={label}
              label={label}
              value={value}
              note={note}
              icon={[
                Building2,
                Zap,
                ChartNoAxesColumnIncreasing,
                TriangleAlert,
              ].map((Icon, i) =>
                i === index ? <Icon key={i} aria-hidden="true" /> : null,
              )}
            />
          ))}
        </section>
        <GlassPanel>
          <div className={s.sectionHead}>
            <div>
              <h2>Your portfolio</h2>
              <p className={s.muted}>
                Select a building to investigate its monthly readings.
              </p>
            </div>
            <span className={s.count}>{rows.length} buildings</span>
          </div>
          <div className={s.controls}>
            <fieldset>
              <legend className={s.srOnly}>Filter buildings</legend>
              {[
                ["all", "All buildings"],
                ["increased", "Usage increased"],
                ["incomplete", "Incomplete data"],
              ].map(([value, label]) => (
                <Button
                  key={value}
                  aria-pressed={filter === value}
                  onClick={() => setFilter(value)}
                >
                  {label}
                </Button>
              ))}
            </fieldset>
            <label>
              Sort by
              <Select value={sort} onChange={(e) => setSort(e.target.value)}>
                <option value="name">Building name</option>
                <option value="change">YoY change ↓</option>
              </Select>
            </label>
          </div>
          <div className={s.scroll}>
            <table>
              <caption className={s.srOnly}>
                Portfolio electricity readings for {year}
              </caption>
              <thead>
                <tr>
                  <th>Building</th>
                  <th>Annual use · kWh</th>
                  <th>YoY change</th>
                  <th>Valid months</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <TableRow
                    key={r.building.id}
                    selected={active?.building.id === r.building.id}
                  >
                    <td>
                      <Button
                        className={s.building}
                        aria-pressed={active?.building.id === r.building.id}
                        onClick={() => setSelected(r.building.id)}
                      >
                        {r.building.name}
                      </Button>
                      <small>{r.building.type}</small>
                    </td>
                    <td>{number(r.current.total)}</td>
                    <td>{percent(r.change)}</td>
                    <td>
                      {r.current.complete}/12{" "}
                      <span className={s.muted}>· {year}</span>
                    </td>
                    <td>
                      <Badge
                        kind={
                          r.incomplete
                            ? "incomplete"
                            : r.increased
                              ? "increased"
                              : "complete"
                        }
                      >
                        {r.incomplete ? (
                          <TriangleAlert aria-hidden="true" />
                        ) : r.increased ? (
                          <TrendingUp aria-hidden="true" />
                        ) : (
                          <CircleCheck aria-hidden="true" />
                        )}
                        {r.status}
                      </Badge>
                    </td>
                  </TableRow>
                ))}
              </tbody>
            </table>
          </div>
          {!rows.length && !loading && !error && (
            <p>
              No buildings match.{" "}
              <Button onClick={() => setFilter("all")}>Reset filters</Button>
            </p>
          )}
        </GlassPanel>
        <GlassPanel aria-label="Building investigation">
          {active ? (
            <>
              <div className={s.sectionHead}>
                <div>
                  <p className={s.eyebrow}>BUILDING INVESTIGATION</p>
                  <h2>{active.building.name}</h2>
                  <p className={s.muted}>Monthly electricity use · kWh</p>
                </div>
                <span className={s.badge}>{active.status}</span>
              </div>
              <p>
                {active.incomplete
                  ? "Annual comparison unavailable: resolve the reading issues below."
                  : active.previous.total === 0
                    ? "Percentage change unavailable because the previous annual total is zero."
                    : `${percent(active.change)} compared with ${year - 1}.`}{" "}
                Usage increased is a simple demo rule, not evidence of
                inefficiency or emissions.
              </p>
              <div className={s.legend}>
                <span>● {year}</span>
                <span>● {year - 1}</span>
              </div>
              <div className={s.chart}>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={months.map((month, i) => ({
                      month,
                      current: active.current.values[i],
                      previous: active.previous.values[i],
                    }))}
                  >
                    <CartesianGrid
                      stroke="var(--glass-border)"
                      vertical={false}
                    />
                    <XAxis
                      tick={{ fill: "var(--muted)" }}
                      dataKey="month"
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      tick={{ fill: "var(--muted)" }}
                      tickLine={false}
                      axisLine={false}
                      width={65}
                    />
                    <Tooltip
                      contentStyle={{
                        background: "var(--surface)",
                        borderColor: "var(--border)",
                        color: "var(--text)",
                      }}
                      labelStyle={{ color: "var(--text)" }}
                      formatter={(value) => `${number(Number(value))} kWh`}
                    />
                    <Area
                      name={String(year - 1)}
                      dataKey="previous"
                      stroke="var(--chart-previous)"
                      fill="var(--chart-previous-fill)"
                      fillOpacity={0.18}
                      strokeWidth={2}
                      dot={{ r: 3, fill: "var(--chart-previous)" }}
                      connectNulls={false}
                    />
                    <Area
                      name={String(year)}
                      dataKey="current"
                      stroke="var(--chart-current)"
                      fill="var(--chart-current-fill)"
                      fillOpacity={0.22}
                      strokeWidth={2}
                      dot={{ r: 3, fill: "var(--chart-current)" }}
                      connectNulls={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              {[active.current, active.previous].map((result, i) =>
                result.issues.length ? (
                  <p key={i} className={s.issue}>
                    {year - i}: {result.issues.join("; ")}.
                  </p>
                ) : null,
              )}
              <details>
                <summary>View monthly data table</summary>
                <div className={s.scroll}>
                  <table>
                    <caption>
                      Monthly electricity · kWh. Missing means unavailable; 0 is
                      a recorded zero.
                    </caption>
                    <thead>
                      <tr>
                        <th>Month</th>
                        <th>{year}</th>
                        <th>{year - 1}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {months.map((month, i) => (
                        <TableRow key={month}>
                          <th>{month}</th>
                          <td>
                            {active.current.values[i] === null
                              ? "Missing / invalid"
                              : number(active.current.values[i])}
                          </td>
                          <td>
                            {active.previous.values[i] === null
                              ? "Missing / invalid"
                              : number(active.previous.values[i])}
                          </td>
                        </TableRow>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            </>
          ) : (
            <p>
              Select a visible building to investigate its electricity readings.
            </p>
          )}
        </GlassPanel>
        <footer>
          WattScope · Independent portfolio project ·{" "}
          {source === "synthetic"
            ? "All data is synthetic"
            : "BDG2 historical measurements · Not live utility data"}
        </footer>
      </main>
    </div>
  );
}
