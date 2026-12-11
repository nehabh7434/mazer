# Northline Analytics

A data-driven business analytics dashboard built by customising [Mazer](https://github.com/zuramai/mazer), the Bootstrap 5 admin template by [Saugi](https://saugi.me). All data is fictional.

## Setup

Requires Node 18+ and Yarn 1 (the repository ships a `yarn.lock`).

```bash
yarn install
yarn dev        # http://localhost:5173
yarn test       # data-layer unit tests
yarn build      # production files in dist/
yarn preview    # serve the build
```

Serve `dist/` over HTTP. Opening `index.html` from disk blocks `fetch`, and the dashboard will show its error state.

## Features

- Four KPI cards (net revenue, paid orders, average order value, conversion rate) with sparklines and change against the previous period.
- Revenue trend with previous-period comparison, plus revenue by category and by channel. Each chart has a table view.
- Date presets (7D, 30D, 90D, 12M, All) and a validated custom range.
- Orders table with search, status filter, sorting and pagination. Rows become cards on small screens.
- Light and dark themes. The system preference applies until you choose; your choice is then saved.
- Loading, empty and error (with retry) states.
- Off-canvas navigation with Escape to close, focus management, skip link, visible focus and reduced-motion support.

## Architecture

| Path | Purpose |
| --- | --- |
| `src/index.html` | Dashboard markup |
| `src/layouts/analytics.html`, `src/partials/analytics-*.html` | Layout, sidebar, navbar, footer |
| `src/assets/scss/pages/analytics.scss` | Theme tokens and component styles |
| `src/assets/js/dashboard/data.js` | Loading, validation, filtering, aggregation (no DOM) |
| `src/assets/js/dashboard/view.js` | KPI, table and pagination rendering |
| `src/assets/js/dashboard/charts.js` | ApexCharts configuration and lifecycle |
| `src/assets/js/dashboard/shell.js` | Navigation behaviour |
| `src/assets/js/dashboard/main.js` | State and event wiring |
| `src/static/data.json` | Sample data (`yarn data` regenerates it) |

## Data flow

`data.json` → `loadData` (fetch with timeout, validation) → date range → KPIs, charts and table, all computed from the same rows.

```json
{
  "meta": { "currency": "USD" },
  "traffic": [{ "date": "2026-11-30", "sessions": 210 }],
  "orders": [{ "id": "NL-1", "date": "2026-11-30", "customer": "Aster Labs", "product": "Insights Pro",
               "category": "Subscriptions", "channel": "Direct", "region": "Europe", "status": "Paid", "amount": 129 }]
}
```

Definitions:

- **Net revenue, paid orders, average order value** count only `Paid` orders.
- **Conversion rate** is all orders divided by sessions.
- **Presets** end on the latest date in the data, not today, so static samples never go blank.
- **Comparisons** appear only when the data covers the whole previous period.

To use an API, change `data-source` on `<main id="dashboard">` in `src/index.html` to an endpoint returning the same shape. A cross-origin endpoint needs CORS. For testing, `?data=<same-origin path>` overrides the source.

## Customisation decisions

- Mazer's Nunjucks build, Sass, sidebar component, theme switch and ApexCharts are reused. No dependencies were added.
- The dashboard has its own layout and partials, so Mazer's originals stay intact.
- Only the dashboard is built. Demo pages remain in `src/` for reference but are left out of the output; add them to `files` and `modulesToCopy` in `vite.config.js` to restore them.
- Colours are CSS custom properties under `body.analytics`, so changing the accent or surfaces happens in one place.
- Filtering and paging run in the browser, which suits a few thousand rows. Larger sets should be paged by the API.

## Known limitations

- The inherited `Dockerfile` was not updated or tested.
- The JavaScript and CSS bundles are about 145 kB and 87 kB gzipped, mostly ApexCharts and Mazer's base styles.

## License

MIT, as in the original project. See [LICENSE](LICENSE): copyright Ahmad Saugi.
