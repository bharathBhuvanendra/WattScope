"use client";
import { useState } from "react";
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
import s from "./page.module.css";
import ThemeControl from "./theme-control";
import { Button, Select, GlassPanel, MetricCard, Badge, TableRow } from "./ui";
const number = (v: number | null) =>
  v === null ? "Unavailable" : v.toLocaleString("en-CA");
const percent = (v: number | null) =>
  v === null ? "Unavailable" : `${v > 0 ? "+" : ""}${v.toFixed(1)}%`;
export default function Dashboard() {
  const [year, setYear] = useState(2025),
    [filter, setFilter] = useState("all"),
    [sort, setSort] = useState("name"),
    [selected, setSelected] = useState<string | null>("building-1");
  const rows = buildings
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
          your electricity data.<p>Synthetic portfolio · Demo</p>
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
          <label>
            Reporting year
            <Select
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
            >
              <option>2025</option>
              <option>2024</option>
            </Select>
          </label>
        </header>
        <div className={s.notice}>
          <span>
            <Info aria-hidden="true" /> Synthetic dataset
          </span>{" "}
          Fictional buildings and readings for demonstration only.
        </div>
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
          {!rows.length && (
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
          WattScope · Independent portfolio project · All data is synthetic
        </footer>
      </main>
    </div>
  );
}
