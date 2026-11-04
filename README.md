# WattScope

A small commercial-building electricity investigation dashboard built with Next.js, React, TypeScript, Recharts, and CSS Modules. Synthetic mode uses fictional buildings and readings. API mode uses public historical measurements from Building Data Genome 2 (BDG2). This independent portfolio project is not affiliated with Cambio.

## Dev preview

[Open the WattScope dev preview](https://wattscope-myef3yb0w-bharathbhuvanendra-4657s-projects.vercel.app).

Pushes to `dev` trigger a Vercel preview deployment. Find the URL for each successful deployment in the [GitHub Actions workflow](https://github.com/bharathBhuvanendra/WattScope/actions/workflows/deploy-dev.yml).

## Run locally

Use Node.js 20.9 or newer. Run `npm ci`, then `npm run dev` and open http://localhost:3000. Run `npm run build` followed by `npm start` for production.

## Workflow

Choose a data source and reporting year, then use the portfolio briefing and **Where to look next** cards to find usage increases and data gaps. Search by building name or type, filter the building table, and sort by name or year-over-year change. Portfolio totals and attention counts cover the full dataset for the selected year. The table shows the filtered subset.

Open a building investigation to compare monthly readings, inspect the confidence and coverage of the comparison, and review the underlying readings. Open **About this data** from the navigation rail for the active source and its caveats. Use **UI appearance** to select Default, Light, or Dark. Default follows the device setting, and WattScope remembers the selection in the browser.

## Files

- `lib/energy.ts`: supplied data types, annual validation, and comparison rules.
- `lib/data.ts`: ten deterministic fictional buildings with monthly data for 2024–2025.
- `app/page.tsx`: restores the data source from URL parameters; `app/dashboard.tsx`: client dashboard and derived presentation data.
- `app/make-dashboard.css` and `app/make-appearance.css` style the redesigned dashboard and appearance picker. `app/watt-assistant.css` styles the briefing and assistant. See [design system documentation](design-system/README.md) for tokens and theme styles.
- `lib/portfolio.ts` provides the shared portfolio summaries and comparison rules used by the dashboard and assistant.
- `app/watt-assistant.tsx` renders the briefing and chat. `app/api/assistant/route.ts` handles free-form questions.
- `lib/historical-dataset.ts` shares the cached BDG2 dataset between the building and assistant endpoints.
- `tests/`: focused calculation and interaction tests.

## Calculation rules

Annual totals require exactly twelve unique months with finite, non-negative values. Missing, null, duplicate, invalid-month, negative, and non-finite readings prevent annual totals. Issues identify months where possible. A legitimate zero remains zero. Charts leave gaps for unavailable readings.

Percentage change is `(current - previous) / previous * 100`. Both years must be complete and the previous total must be nonzero. The dashboard flags usage increases when a valid percentage change is positive. It labels a complete comparison with a previous total of zero as **Zero baseline** and excludes it from percentage rankings.

The electricity summary sums only available annual totals and explicitly labels that scope. Valid-month counts in the portfolio refer to the reporting year; incomplete comparison status considers both years. Selecting 2024 intentionally demonstrates an unavailable prior-year comparison because no 2023 data exists.

## Engineering decisions

The data model preserves `null` separately from zero. Validation is pure and separate from React so it can be tested directly. UI state contains reporting year, filter, sort, selected ID, data source, and remote request state. Totals, statuses, counts, and chart series are derived during render; ten buildings do not justify memoization or an external state library. Synthetic mode uses deterministic TypeScript fixtures. API mode calls a same-origin server route, which streams the public source CSV and returns a small monthly dataset using the same Building model. CSS Modules keep styles scoped.

Native buttons, labeled selects, semantic tables, visible focus rings, and text status labels support keyboard and assistive technology use. The monthly table provides the values behind the chart. Narrow screens stack cards and use horizontally scrollable tables.

## Verification

Run `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build`. Tests cover electricity calculations, historical import, dashboard interactions, source restoration, theme preferences, and assistant API behavior. Recharts is mocked in component tests because jsdom cannot measure responsive SVG layouts.

## Limitations and future work

The historical data cache lives in server memory. The browser stores appearance preferences, and chat history lasts for the current dashboard session. The fixture demonstrates missing months and a zero baseline. Visual browser QA and manual screen-reader testing remain separate checks.

Branches: `master` is the baseline, `qa` is available for verification, and ongoing implementation uses `dev`.

## Public API data mode

Use the Data source dropdown to switch between Synthetic data (2024–2025) and API data · BDG2 (2016–2017). The selected source is preserved in the URL (`?source=api` or `?source=synthetic`), so returning after navigation or reloading restores the matching source, year, and attribution. API mode fetches its data again through the cached endpoint on mount. Changing source resets the year, filter, and selection; records from the two sources are never mixed. API mode has loading, error, retry, and fetch controls. A failed fetch never silently displays synthetic records.

`GET /api/buildings` fetches the public BDG2 raw electricity CSV from GitHub's LFS media host. This is WattScope's API over a downloadable research dataset, not a third-party live utility API. It requires outbound HTTPS and no API key or paid service. The first fetch streams the full upstream CSV on the server, selecting only ten office/retail columns; only 240 monthly values are returned to the browser. The request has a 120-second timeout and a 600 MB input limit. Simultaneous requests share one download. The small aggregated response is cached in process memory for 24 hours; Fetch API data reuses that cache, and a server restart clears it. Deployments with short execution limits would need a scheduled import or persistent cache before production use.

Every month requires the full expected set of unique hourly labels, with finite non-negative kWh. Missing, duplicate, negative, or invalid hours make that month null. February 2016 includes leap day. Zero values are kept as supplied, not interpreted as verified operational zeros. Source-local hourly labels remain unchanged; no timezone conversion or estimation is performed. All 24 months are returned for each building, including unavailable ones.

Source and citation: Miller et al., _The Building Data Genome Project 2_, Scientific Data 7, 368 (2020), https://doi.org/10.1038/s41597-020-00712-x. Source: https://github.com/buds-lab/building-data-genome-project-2. The upstream repository's original Attribution-ShareAlike licence is preserved in `public/data/BDG2-LICENSE.txt`; data adaptations retain those terms. Detailed attribution and transformations are in `public/data/README.md`. The licence applies to imported data and its adaptations separately from application code. No endorsement is implied.

Run `node scripts/check-api.mjs` on Node 22.18+ with network access for a real upstream smoke check. Unit and UI tests remain offline. The live check returned ten buildings, 240 monthly entries, and 207 complete monthly totals; source data may change. Browser visual and screen-reader QA remain unverified for the new controls.

## Ask Wattscope

The portfolio briefing and suggested questions use local calculations. In **Ask Wattscope**, choose Entire portfolio, Current table, or the selected building when available. Current table follows the active search and filter. Building evidence links open the corresponding investigation.

For free-form questions, add `OPENAI_API_KEY` to `.env.local` and restart the dev server. Optionally set `OPENAI_MODEL` to a Responses API model that supports Structured Outputs. The application default is `gpt-4o-mini`. Keep the key server-side and out of source control.

The assistant endpoint loads the selected dataset and calculates the facts before sending the question and scoped electricity readings to OpenAI. Follow-ups use up to four prior answers from the same scope. Changing the source or year starts a fresh chat. Add authentication or rate limiting before enabling a funded key on a public deployment.
