# Energy Signals

A small commercial-building electricity investigation dashboard built with Next.js, React, TypeScript, Recharts, and CSS Modules. All buildings and readings are synthetic. This independent portfolio project is not affiliated with Cambio.

## Run locally

Use Node.js 20.9 or newer. Run `npm ci`, then `npm run dev` and open http://localhost:3000. Run `npm run build` followed by `npm start` for production.

## Workflow

Choose a reporting year, scan the portfolio summary, filter buildings by increased use or incomplete data, and sort by name or percentage change. Select a building to inspect its chart, validation issues, and expandable monthly data table. Summary counts reflect the current filter. Selection is only shown while the building is visible.

## Files

- `lib/energy.ts`: supplied data types, annual validation, and comparison rules.
- `lib/data.ts`: ten deterministic fictional buildings with monthly data for 2024–2025.
- `app/page.tsx`: dashboard and derived presentation data.
- `app/page.module.css`: responsive visual design inspired by the supplied UI reference.
- `tests/`: focused calculation and interaction tests.

## Calculation rules

Annual totals require exactly twelve unique months with finite, non-negative values. Missing, null, duplicate, invalid-month, negative, and non-finite readings prevent annual totals. Issues identify months where possible. A legitimate zero remains zero. Charts leave gaps for unavailable readings.

Percentage change is `(current - previous) / previous * 100`. Both years must be complete and the previous total must be nonzero. A complete zero baseline still permits an absolute usage-increased comparison. Usage increased means only that the current total exceeds the previous total; it does not diagnose inefficiency, emissions, or causes.

The electricity summary sums only available annual totals and explicitly labels that scope. Valid-month counts in the portfolio refer to the reporting year; incomplete comparison status considers both years. Selecting 2024 intentionally demonstrates an unavailable prior-year comparison because no 2023 data exists.

## Engineering decisions

The data model preserves `null` separately from zero. Validation is pure and separate from React so it can be tested directly. UI state contains only reporting year, filter, sort, and selected ID. Totals, statuses, counts, and chart series are derived during render; ten buildings do not justify memoization or an external state library. Local deterministic TypeScript data avoids network and API complexity while preserving the supplied model. CSS Modules keep styles scoped.

Native buttons, labeled selects, semantic tables, visible focus rings, and text status labels support keyboard and assistive technology use. The monthly table provides the values behind the chart. Narrow screens stack cards and use horizontally scrollable tables.

## Verification

Run `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build`. Unit tests cover validation and arithmetic, and a component test covers filtering, selection, and incomplete data. Recharts is mocked in component tests because jsdom cannot measure responsive SVG layouts; this does not verify browser rendering.

## Limitations and future work

No persistence, authentication, utility integrations, emissions estimates, or backend. The fixture demonstrates null months and a zero baseline; malformed records are covered in unit tests. Visual browser QA and manual screen-reader testing remain separate checks. Future improvements could include user-provided file validation and additional chart accessibility testing.

Branches: `master` is the baseline, `qa` is available for verification, and ongoing implementation uses `dev`. No deployment is configured.
