# Browser test (optional, not needed to use the app)

`e2e.mjs` drives the built application in headless Chromium with Playwright and prints PASS/FAIL for every check.

```
npm run build && npx vite preview --port 4173 --host localhost   # terminal 1 (project root)
cd e2e && npm init -y && npm i playwright && npx playwright install chromium   # once
BASE=http://localhost:4173 node e2e.mjs                           # terminal 2
BASE=http://localhost:4173 node audit.mjs                         # regression and audit test (own isolated profile)
```

It uses a fresh browser profile, so the demonstration data is loaded automatically. It creates and deletes its own test mission and changes the demonstration data only through the visible buttons (it removes and reloads it). Screenshots and a sample PDF go to `e2e/out/`.

`audit.mjs` starts from empty storage, creates its own fictional missions and observations through the real forms, and checks mission creation (incomplete form, double click, refresh, duplicate), the workspace, comparison figures, report, CSV, two tabs, deletion and a phone-sized screen.
