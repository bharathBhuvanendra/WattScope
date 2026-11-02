"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import ThemeControl from "./theme-control";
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
import { Button, Select, Badge, TableRow } from "./ui";
function Icon({ name }: { name: string }) {
  const size =
    name === "activity"
      ? 25
      : name === "Settings2" || name === "X"
        ? 20
        : name === "TrendingUp" || name === "CircleAlert"
          ? 18
          : [
                "ArrowUpRight",
                "Minus",
                "CircleAlert2",
                "TrendingUp1",
                "Info1",
              ].includes(name)
            ? 14
            : ["Info", "ChevronRight"].includes(name)
              ? 15
              : 16;
  return (
    <Image
      className={s.icon}
      src={"/figma/" + name + ".svg"}
      width={size}
      height={size}
      unoptimized
      alt=""
      aria-hidden="true"
    />
  );
}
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
        (filter === "increased"
          ? r.change !== null && r.change > 0
          : r.incomplete),
    )
    .sort((a, b) =>
      sort === "name"
        ? a.building.name.localeCompare(b.building.name)
        : (b.change ?? -Infinity) - (a.change ?? -Infinity),
    );
  const active = rows.find((r) => r.building.id === selected);
  const portfolio = dataset.map((building) => ({
    building,
    ...analyze(building, year),
  }));
  const increases = portfolio
    .filter((r) => r.change !== null && r.change > 0)
    .sort((a, b) => (b.change ?? 0) - (a.change ?? 0));
  const gaps = portfolio.filter((r) => r.incomplete);
  const zeroes = portfolio.filter(
    (r) => !r.incomplete && r.previous.total === 0,
  );
  const total = portfolio.reduce((sum, r) => sum + (r.current.total ?? 0), 0);

  return (
    <div className={s.shell}>
      <header className={s.topbar}>
        <div className={s.brandNav}>
          <Link className={s.brand} href="/">
            <Icon name="activity" />
            <span>WattScope</span>
          </Link>
          <a className={s.nav} href="#portfolio">
            Portfolio overview
          </a>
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
          <details className={s.settings}>
            <summary aria-label="Display settings">
              <Icon name="Settings2" />
            </summary>
            <ThemeControl />
          </details>
          <span className={s.avatar} aria-label="Demo account">
            FM
          </span>
        </div>
      </header>
      <div className={s.workspace}>
        <main className={s.main}>
          <header className={s.header}>
            <p className={s.eyebrow}>PORTFOLIO / OVERVIEW</p>
            <h1>Electricity dashboard</h1>
            <p className={s.muted}>
              Spot a signal. Explore the readings behind it.
            </p>
          </header>
          <div className={s.notice}>
            <span>
              <Icon name="Info" />{" "}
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
                    Retrieved{" "}
                    {new Date(remote.fetchedAt).toLocaleString("en-CA")} ·
                    cached up to 24 hours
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
                  {remote?.buildings.length ?? 0} buildings loaded from the
                  public dataset.
                </p>
              )}
              <Button disabled={loading} onClick={() => void loadRemote()}>
                {error ? "Retry API data" : "Fetch API data"}
              </Button>
            </div>
          )}

          <section className={s.summary} aria-label="Portfolio summary">
            <div>
              <h2>{increases.length} buildings have higher annual usage.</h2>
              <p>
                Across {portfolio.length} buildings,{" "}
                {portfolio.filter((r) => r.change !== null).length} have a valid
                year-on-year comparison.
                <br />
                {gaps.length} comparisons are incomplete; {zeroes.length}{" "}
                {zeroes.length === 1 ? "has" : "have"} a zero baseline.
              </p>
            </div>
            <div className={s.total}>
              <p>ELECTRICITY RECORDED · {year}</p>
              <strong>
                {number(total)} <span>kWh</span>
              </strong>
              <p>
                Sum of available complete annual totals · not whole-portfolio
                coverage
              </p>
            </div>
          </section>
          <section className={s.queues} aria-label="Attention queues">
            <div>
              <h2>
                <Icon name="TrendingUp" />
                Investigate usage <small>{increases.length}</small>
              </h2>
              <p>
                Complete-year increases vs {year - 1}. A signal, not proof of
                inefficiency.
              </p>
              <div className={s.queueList}>
                {increases.map((r) => (
                  <Button
                    key={r.building.id}
                    aria-label={"Investigate " + r.building.name}
                    className={s.queueItem}
                    data-active={selected === r.building.id}
                    onClick={() => {
                      setFilter("all");
                      setSelected(r.building.id);
                    }}
                  >
                    <span>
                      {r.building.name}
                      {selected === r.building.id && <em>OPEN</em>}
                    </span>
                    <span className={s.amber}>
                      {percent(r.change)} <Icon name="ArrowUpRight" />
                    </span>
                  </Button>
                ))}
              </div>
            </div>
            <div>
              <h2>
                <Icon name="CircleAlert" />
                Resolve data gaps <small>{gaps.length}</small>
              </h2>
              <p>Annual change needs 12 months in both years.</p>
              {gaps.map((r) => (
                <Button
                  key={r.building.id}
                  aria-label={"Resolve data for " + r.building.name}
                  className={s.gapItem}
                  onClick={() => {
                    setFilter("all");
                    setSelected(r.building.id);
                  }}
                >
                  <Icon name="CircleAlert1" />
                  <span>
                    {r.building.name}
                    <small>
                      {year}: {r.current.complete}/12 months ·{" "}
                      {r.current.total === null
                        ? "annual total unavailable"
                        : "two-year comparison incomplete"}
                    </small>
                  </span>
                  <Icon name="ChevronRight" />
                </Button>
              ))}
            </div>
          </section>
          {zeroes.length > 0 && (
            <p className={s.zeroNote}>
              <Icon name="Info" />
              {zeroes.map((r) => r.building.name).join(", ")} has a zero
              baseline. No percentage change is calculated; it is not counted as
              a usage increase.
            </p>
          )}
          <section className={s.portfolio}>
            <div className={s.sectionHead}>
              <h2 id="portfolio">
                All buildings <small>{rows.length} buildings</small>
              </h2>
              <p>Select a building to explore its evidence</p>
            </div>
            <details className={s.filterDetails}>
              <summary>Filter and sort buildings</summary>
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
                  <Select
                    value={sort}
                    onChange={(e) => setSort(e.target.value)}
                  >
                    <option value="name">Building name</option>
                    <option value="change">YoY change ↓</option>
                  </Select>
                </label>
              </div>
            </details>
            <div className={s.scroll}>
              <table>
                <caption className={s.srOnly}>
                  Portfolio electricity readings for {year}
                </caption>
                <thead>
                  <tr>
                    <th>Building</th>
                    <th>{year} use · kWh</th>
                    <th>vs {year - 1}</th>
                    <th>{year} coverage</th>
                    <th>Signal</th>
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
                      <td>
                        {r.incomplete
                          ? "Comparison incomplete"
                          : r.change === null
                            ? "Not calculated"
                            : percent(r.change)}
                      </td>
                      <td>{r.current.complete}/12 </td>
                      <td>
                        <Badge
                          kind={
                            r.previous.total === 0 && !r.incomplete
                              ? "complete"
                              : r.incomplete
                                ? "incomplete"
                                : r.increased
                                  ? "increased"
                                  : "complete"
                          }
                        >
                          {r.incomplete ? (
                            <Icon name="CircleAlert2" />
                          ) : r.increased && r.previous.total !== 0 ? (
                            <Icon name="TrendingUp1" />
                          ) : (
                            <Icon
                              name={r.previous.total === 0 ? "Info1" : "Minus"}
                            />
                          )}
                          {r.incomplete ? "Missing readings" : r.status}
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

            <p className={s.coverageNote}>
              Coverage refers to the reporting year only. Annual change is shown
              only when both years have 12 months and the previous annual total
              is above zero.
            </p>
          </section>
          <footer>
            <span>WattScope · Independent portfolio project</span>
            <span>
              {source === "synthetic"
                ? "All data is synthetic"
                : "BDG2 historical measurements · Not live utility data"}
            </span>
          </footer>
        </main>
        <aside className={s.investigation} aria-label="Building investigation">
          {active ? (
            <>
              <div className={s.panelControls}>
                <p className={s.eyebrow}>BUILDING INVESTIGATION</p>
                <Button
                  aria-label="Close investigation"
                  onClick={() => setSelected(null)}
                >
                  <Icon name="X" />
                </Button>
              </div>
              <h2>{active.building.name}</h2>
              <p className={s.buildingMeta}>
                {active.building.type} · Reporting year {year}
              </p>
              <span className={s.signal}>{active.status}</span>
              <div className={s.annualEvidence}>
                <p>{year} annual electricity use</p>
                <div>
                  <strong>
                    {number(active.current.total)} <span>kWh</span>
                  </strong>
                  <b className={s.amber}>{percent(active.change)}</b>
                </div>
                <p>
                  {active.incomplete
                    ? "Annual comparison unavailable"
                    : active.previous.total === 0
                      ? "Percentage change unavailable: zero baseline"
                      : "Compared with the complete " + (year - 1) + " year"}
                </p>
              </div>
              <div className={s.interpretation}>
                <strong>
                  {active.incomplete
                    ? "Complete readings come first."
                    : "Higher usage is a starting point."}
                </strong>
                <p>
                  {active.incomplete
                    ? "Resolve the reading issues below before comparing annual totals."
                    : "This increase is not evidence of waste or inefficiency. WattScope shows the signal; its cause needs investigation outside this workspace."}
                </p>
              </div>
              <h3>
                Monthly electricity use <small>kWh · trend view</small>
              </h3>
              <div className={s.legend}>
                <span>{year}</span>
                <span>{year - 1}</span>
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
                      interval={1}
                      tick={{ fill: "var(--muted)" }}
                      dataKey="month"
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis hide domain={["auto", "auto"]} />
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
                      fillOpacity={0}
                      strokeWidth={2}
                      isAnimationActive={false}
                      dot={false}
                      connectNulls={false}
                    />
                    <Area
                      name={String(year)}
                      dataKey="current"
                      stroke="var(--chart-current)"
                      fill="var(--chart-current-fill)"
                      fillOpacity={0}
                      strokeWidth={2}
                      isAnimationActive={false}
                      dot={false}
                      connectNulls={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              <section className={s.evidence}>
                <h3>Comparison evidence</h3>
                <dl>
                  <div>
                    <dt>{year} coverage</dt>
                    <dd>{active.current.complete}/12 months</dd>
                  </div>
                  <div>
                    <dt>Annual comparison</dt>
                    <dd>
                      {active.incomplete
                        ? "Incomplete years"
                        : "Complete years"}
                    </dd>
                  </div>
                  <div>
                    <dt>Change vs {year - 1}</dt>
                    <dd>{percent(active.change)}</dd>
                  </div>
                </dl>
              </section>
              <h3>
                Data gaps{" "}
                <small>
                  {active.incomplete
                    ? "Readings need attention"
                    : "None indicated"}
                </small>
              </h3>
              {!active.incomplete && (
                <p className={s.muted}>
                  No missing readings are flagged for this building.
                  Current-year coverage and comparison validity are separate
                  checks.
                </p>
              )}{" "}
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
              <p className={s.selectionContext}>
                <Icon name="PanelRight" />
                Building list stays visible while you investigate.
              </p>
            </>
          ) : (
            <p>
              Select a visible building to investigate its electricity readings.
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}
