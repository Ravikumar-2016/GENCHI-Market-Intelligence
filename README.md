# GENCHI Market Intelligence

Live prototype: **https://genchimarketintelligence.vercel.app/**

A prototype that turns store observations, recorded by a KUROKO (GENCHI's local human worker), into structured retail market research. Built by Gunti Ravi Kumar during a self-directed internship at toraru Co., Ltd.

> **All sample records are fictional demonstration data** (beverages in Tokyo, snacks in Osaka, cosmetics in Kyoto), labelled DEMO. They are not real field research.

## Problem addressed
A company abroad that wants to know how its products are priced, stocked and displayed in Japanese stores has to send staff or hire an agency. A remote KUROKO visit produces chat, video and photos, but not comparable, structured data. This prototype shows how those observations could become organised research with photo evidence. (That need is a hypothesis; no customer has validated it.)

## Features
- **Dashboard:** mission, store and product statistics, progress and deadlines, charts, recent activity, quick actions.
- **Research missions:** create, view, edit, delete; objective, location, category, target stores, instructions, deadline, status. Duplicate titles are refused.
- **KUROKO workspace:** research brief, store checklist, observation form on the same page, evidence attachment, comments, task and mission completion. Designed to work on a phone.
- **Store observations:** product, brand, price and currency, pack size, stock, shelf placement, promotion, date, notes, photos; search and filters; a warning for near-identical entries.
- **Market comparison:** min / max / average / median price, price per standard unit, product, brand and store comparison, store price index, availability, coverage, charts.
- **Evidence:** photo gallery linked to observations, large preview, captions.
- **About and official links:** an About page and a footer with links to the official toraru website, Instagram and LinkedIn (they open in a new tab). The prototype is presented as an independent internship project, not an official toraru product.
- **Reports:** executive summary, ten numbered sections, key findings from fixed rules (no AI), limitations, CSV export, print layout for A4 / Save as PDF.

## Where data is stored
Everything, including photographs, is stored in **your own browser** (IndexedDB). There is no server, database service or account. Data is local to each browser: it is **not shared between users or devices** and is lost if the browser's site data is cleared. This is a single-user prototype, not a collaborative platform. The Dashboard has buttons to reload or remove the demonstration data.

## Architecture and stack
React 18, TypeScript, Vite, Tailwind CSS 4, Recharts, React Router, lucide-react icons. No AI, paid API, key, OCR, translation or login service. It deploys to Vercel as static files with no environment variables.
```
src/api.ts         pages call REST-style paths; the calls are answered locally
src/local/         storage.js (IndexedDB), api.js (rules, filters, reports), seed.js (demo data)
src/lib/           validate, analytics, report, csv: pure functions
src/pages/         the seven screens;  src/ui.tsx shared design system;  src/charts.tsx charts
test/              automated tests (Node test runner on a fake IndexedDB)
e2e/               optional Playwright browser test
```
Design notes:
- Records live in memory and are written to IndexedDB after every change; if a write fails the in-memory copy is reloaded so screen and storage cannot drift apart. The app asks the browser for persistent storage.
- Rules (src/local/api.js): a store task completes only with at least one observation for that store; a mission completes only when all tasks are completed; completed or cancelled missions refuse observations; editing the store list keeps tasks that have observations; deleting a record deletes its photos.
- Photos: JPEG, PNG, WebP or GIF; 5 MB each; 5 per upload; the type is verified from the first bytes, not the file name.
- Calculations (src/lib/analytics.js): price per 100 g / kg / 100 ml / litre / piece, median, per-currency statistics (no conversion), product spread, store price index (store price / product average x 100, products seen in 2+ stores), availability %, coverage.
- Reports: findings and the executive summary come from fixed templates filled with computed numbers; CSV is UTF-8 with BOM and neutralises formula characters.

## Testing (8 and 9 December 2026, Windows 11, Node 20.20, Chromium)
- `npm test`: 25 test cases (the runner reports 26 passing including its helper file), 0 failing, including regression tests for the multi-tab data-loss defect and for double submission.
- TypeScript check and production build: no errors.
- Browser test `e2e/e2e.mjs` (fresh profile, built site, demonstration data): 55 of 55 checks.
- Browser regression and audit test `e2e/audit.mjs` (fresh isolated profile, dedicated fictional records, real forms): 50 of 50 checks. It covers empty states, the official links and About page, mission creation through the form (incomplete form, double click, refresh, duplicate title), observations in the workspace, completion rules, comparison figures, CSV, report with photo, print layout, two tabs, cascade delete, every page by direct link on desktop and on a 390 px wide screen, and unknown addresses.
- Both browser tests were also run against the deployed site after the final update.
- Defects found and fixed: (1) a second open tab could overwrite records saved from the first tab; every change now re-reads the stored records first and calls run one at a time; (2) mission form errors were easy to miss (now marked, focused and explained next to the button); (3) on a phone the comparison page could scroll sideways because a wide table stretched the page; tables now scroll inside their own box.
- Not covered by the tests: other browsers, real phones, screen readers, very large data, real camera photographs and HEIC.

## Known limitations
Per-browser data without sync; no login or roles; one currency at a time (no conversion); HEIC photos must be converted first; browser storage quota applies; sample data is fictional.

## Developer setup
Requires Node.js 20.19 or newer.
```
npm install
npm run dev        # development server
npm run build      # type-check and production build into dist/
npm test           # automated tests
```
Browser test: see `e2e/README.md`. Deployment: import the repository on Vercel (Vite preset, build `npm run build`, output `dist`); `vercel.json` rewrites all paths to `index.html`.
