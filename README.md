# GENCHI Market Intelligence

A prototype that turns store observations, recorded by a KUROKO (GENCHI's local human worker), into structured retail market research: research missions, observation collection with photo evidence, price and availability comparisons, charts, rule-based key findings, CSV export and a printable report.

Developer: Gunti Ravi Kumar. Built during a self-directed internship at toraru Co., Ltd.

> **All sample records are fictional demonstration data** (beverages in Tokyo, snacks in Osaka, cosmetics in Kyoto). They are labelled DEMO and are not real field research.

## What it does
- **Dashboard:** mission counts, stores surveyed, products recorded, charts, recent activity.
- **Research missions:** create, view, edit, delete; title, company, objective, location, category, target stores, instructions, deadline, status.
- **KUROKO workspace:** read instructions, record observations, attach photos, comment, mark store tasks and missions complete.
- **Store observations:** store, product, brand, category, price and currency, pack size, stock, shelf placement, promotion, date, notes; search and filters.
- **Market comparison:** min / max / average / median price, price per standardised unit, product, brand and store comparison, store price index, availability, coverage.
- **Evidence:** photo gallery linked to observations.
- **Reports:** ten-section research report from fixed rules (no AI), CSV export, print or save as PDF.

## Where data is stored
Everything, including photographs, is stored in **your own browser** (IndexedDB). There is no server, no database server and no account, and no API key. Data is not shared between devices or browsers, and clearing the browser's site data deletes it. Use the buttons on the Dashboard to reload or remove the demonstration data.

## No external services
No AI or LLM, paid API, translation, OCR, image recognition, payment or login service is used. Calculations and report findings are ordinary code (`src/lib`).

## Run locally
Requires Node.js 20.19 or newer.
```
npm install
npm run dev        # development server
npm run build      # type-check and production build into dist/
npm test           # automated tests (21 cases)
```

## Deploy
It is a static single-page app. On Vercel, import the repository; the Vite preset is detected (build `npm run build`, output `dist`). `vercel.json` rewrites all paths to `index.html`. No environment variables are needed.

## Structure
```
src/api.ts         pages call REST-style paths; answered locally
src/local/         storage.js (IndexedDB), api.js (rules, filters, reports), seed.js (demo data)
src/lib/           validate, analytics, report, csv (pure functions)
src/pages/         the seven screens
test/              automated tests (Node test runner, fake IndexedDB)
e2e/               optional browser test (Playwright), see e2e/README.md
```

## Tests
The automated suite runs the real storage and API code on a fake IndexedDB: 21 test cases, all passing when last run. The optional browser test (`e2e/`) ran 50 checks in Chromium, all passing. Not tested: Firefox, Safari, real phones, accessibility audit, very large data, deployment.

## Limitations
Per-browser data; no login or roles; one currency at a time (no conversion); HEIC photos must be converted first; browser storage quota applies; two tabs editing at once are not coordinated; no real user or customer has tested it.
