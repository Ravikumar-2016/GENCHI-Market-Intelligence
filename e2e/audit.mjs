// Regression and audit suite: drives the real user interface in a fresh, isolated browser profile
// (its own IndexedDB), using dedicated fictional records. Run with BASE=<url> node e2e/audit.mjs
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const BASE = process.env.BASE || 'http://localhost:4173';
const OUT = path.resolve('out'); fs.mkdirSync(OUT, { recursive: true });
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
fs.writeFileSync(path.join(OUT, 'shelf.png'), PNG);
fs.writeFileSync(path.join(OUT, 'notes.txt'), 'plain text');
const results = [];
const check = (name, ok, extra = '') => { results.push({ name, ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ` (${extra})` : ''}`); };

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
const page = await ctx.newPage();
const problems = [];
page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
page.on('console', (m) => { if (m.type() === 'error' && !/status of 4(00|09|22)/.test(m.text())) problems.push(`console: ${m.text()}`); });
page.on('dialog', (d) => d.accept());

const dbRows = (pg, t) => pg.evaluate((tb) => new Promise((res, rej) => {
  const r = indexedDB.open('genchi-market-intelligence');
  r.onerror = () => rej(r.error);
  r.onsuccess = () => { const db = r.result; const q = db.transaction(tb).objectStore(tb).getAll(); q.onsuccess = () => { db.close(); res(q.result); }; q.onerror = () => rej(q.error); };
}), t);
const settle = async (pg = page) => { await pg.waitForLoadState('networkidle'); await pg.waitForTimeout(350); };
const vis = (l) => l.waitFor({ state: 'visible', timeout: 4000 }).then(() => true).catch(() => false);
const go = async (p, pg = page) => { await pg.goto(BASE + p); await settle(pg); };
const nav = async (label) => { await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: label }).click(); await settle(); };
const yes = () => page.getByTestId('confirm-yes').click();

// ---- A. First visit, empty states ----
await go('/');
check('A1 first visit loads the dashboard with demo data', await vis(page.getByRole('heading', { name: 'Dashboard' })) && (await dbRows(page, 'missions')).length === 3);
await page.getByRole('button', { name: /Remove demo/i }).click(); await yes(); await settle();
check('A2 demo data can be removed (empty storage)', (await dbRows(page, 'missions')).length === 0 && (await dbRows(page, 'observations')).length === 0);
check('A3 dashboard empty state is shown without errors', await vis(page.getByRole('heading', { name: 'Dashboard' })) && problems.length === 0, problems[0] || '');
for (const [label, h] of [['Research Missions', 'Research Missions'], ['Store Observations', 'Store Observations'], ['Market Comparison', 'Market Comparison'], ['Evidence', 'Evidence'], ['Reports', 'Reports']]) {
  await nav(label);
  check(`A4 ${label} opens with no data`, await vis(page.getByRole('heading', { name: h, exact: true }).first()));
}

// ---- A5. Official links and About page ----
await nav('About');
check('A5 About page opens and says the prototype is not an official product', await vis(page.getByRole('heading', { name: 'About this prototype' })) && (await page.getByText(/not an official/i).count()) >= 1);
const hrefs = await page.locator('footer a').evaluateAll((as) => as.map((a) => ({ h: a.href, t: a.target, r: a.rel })));
check('A6 footer has the three official links, opening in a new tab', ['https://www.toraru.me/en', 'https://www.instagram.com/genchi_official/', 'https://www.linkedin.com/company/toraru-co-ltd'].every((u) => hrefs.some((x) => x.h === u && x.t === '_blank' && /noopener/.test(x.r))), JSON.stringify(hrefs.map((x) => x.h)));
check('A7 the About page repeats the links', (await page.locator('main a[target="_blank"]').count()) >= 6);

// ---- B. Mission creation through the real form ----
await go('/missions/new');
const submit = page.getByRole('button', { name: 'Create mission' });
await page.getByLabel('Mission title').fill('Audit Tea Check');
await submit.scrollIntoViewIfNeeded(); await submit.click(); await settle();
check('B1 incomplete form is not saved and says so next to the button', (await dbRows(page, 'missions')).length === 0 && await vis(page.getByRole('alert').filter({ hasText: 'was not saved' }).last()));
check('B2 first invalid field is focused', await page.evaluate(() => document.activeElement?.getAttribute('aria-invalid') === 'true'));
check('B3 required deadline is pre-filled', /^\d{4}-\d{2}-\d{2}$/.test(await page.getByLabel('Deadline').inputValue()));
await page.getByLabel('Company name').fill('Fictional Foods KK');
check('B4 a field error clears once that field is edited', (await page.getByText('Company name is required.').count()) === 0);
await page.getByLabel('Product category').fill('Beverages');
await page.getByLabel('Target city').fill('Sendai');
await page.getByLabel('Research objective').fill('Compare green tea prices and shelf presence.');
await page.getByLabel('Target stores').fill('Audit Store Alpha\nAudit Store Beta');
await page.getByLabel('Research instructions').fill('Record price, pack size and stock.');
await submit.dblclick(); await settle();
check('B5 valid form creates the mission and opens it', await vis(page.getByRole('heading', { name: 'Audit Tea Check' })), page.url());
check('B6 double click created exactly one mission', (await dbRows(page, 'missions')).length === 1 && (await dbRows(page, 'tasks')).length === 2);
check('B7 success message shown', await vis(page.getByText('Mission "Audit Tea Check" created.')));
await page.reload(); await settle();
check('B8 mission survives a browser refresh', await vis(page.getByRole('heading', { name: 'Audit Tea Check' })));
await nav('Research Missions');
check('B9 new mission is in the list', (await page.getByText('Audit Tea Check').count()) >= 1);
await page.getByPlaceholder(/search/i).first().fill('zzzz').catch(() => undefined);
await page.getByPlaceholder(/search/i).first().fill('audit').catch(() => undefined); await settle();
check('B10 mission search finds it', (await page.getByText('Audit Tea Check').count()) >= 1);
await go('/missions/new');
await page.getByLabel('Mission title').fill('audit tea check'); await page.getByLabel('Company name').fill('fictional foods kk');
await page.getByLabel('Product category').fill('x'); await page.getByLabel('Target city').fill('y');
await page.getByLabel('Research objective').fill('Another objective text here.'); await page.getByLabel('Target stores').fill('S');
await page.getByRole('button', { name: 'Create mission' }).click(); await settle();
check('B11 duplicate title and company are refused with a message', (await dbRows(page, 'missions')).length === 1 && await vis(page.getByText(/already exists/).first()));

// ---- C. KUROKO workspace and observations with two currencies ----
await nav('KUROKO Workspace');
await page.getByLabel('Research mission').selectOption({ index: 1 });
await page.getByRole('heading', { name: 'Research brief' }).waitFor();
check('C1 workspace shows the instructions', await vis(page.getByText('Record price, pack size and stock.')));
const addObs = async (store, product, brand, price, cur, size, unit, extra = {}) => {
  await page.getByLabel('Store name').fill(store); await page.getByLabel('Product name').fill(product); await page.getByLabel('Brand').fill(brand);
  await page.getByLabel('Price', { exact: false }).first().fill(String(price));
  const curSel = page.getByLabel('Currency'); if (await curSel.count()) await curSel.first().selectOption(cur);
  await page.getByLabel('Packaging size').fill(String(size)); await page.getByLabel(/^Unit/).selectOption(unit);
  if (extra.photo) await page.getByLabel('Choose photographs').setInputFiles(extra.photo);
  await page.getByRole('button', { name: 'Save observation' }).click();
};
await addObs('Audit Store Alpha', 'Green Tea 500 ml', 'Fictional Brand', 150, 'JPY', 500, 'ml', { photo: path.join(OUT, 'shelf.png') });
check('C2 observation with a photo saves', await vis(page.getByText('Saved: Green Tea 500 ml at Audit Store Alpha.')));
await addObs('Audit Store Beta', 'Green Tea 500 ml', 'Fictional Brand', 170, 'JPY', 500, 'ml');
await page.getByText('Saved: Green Tea 500 ml at Audit Store Beta.').waitFor();
await addObs('Audit Store Beta', 'Green Tea 1 L', 'Fictional Brand', 260, 'JPY', 1000, 'ml');
await page.getByText('Saved: Green Tea 1 L at Audit Store Beta.').waitFor();
await page.getByLabel('Price', { exact: false }).first().fill('abc').catch(() => undefined);
await page.getByLabel('Store name').fill('Audit Store Beta'); await page.getByLabel('Product name').fill('Bad Price'); await page.getByLabel('Brand').fill('B');
await page.getByLabel('Price', { exact: false }).first().fill('-1'); await page.getByRole('button', { name: 'Save observation' }).click();
check('C3 negative price is rejected with a message', await vis(page.getByText('Price cannot be negative.')));
const obs = await dbRows(page, 'observations'); const photos = await dbRows(page, 'photos'); const blobs = await dbRows(page, 'blobs');
check('C4 three observations stored, linked to tasks; one photo with its binary', obs.length === 3 && obs.every((o) => o.task_id) && photos.length === 1 && blobs.length === 1, `${obs.length} obs`);
await page.getByLabel('Choose photographs').setInputFiles(path.join(OUT, 'notes.txt')).catch(() => undefined);
check('C5 a non-image file is refused', await vis(page.getByText(/not a supported image|only JPEG|JPEG, PNG/i).first()));

// ---- D. Tasks and mission status ----
await go('/missions'); await page.getByText('Audit Tea Check').first().click(); await settle();
await page.getByRole('button', { name: 'Activate' }).click(); await settle();
check('D1 mission can be activated from its detail page', (await dbRows(page, 'missions'))[0].status === 'active');
await nav('KUROKO Workspace'); await page.getByLabel('Research mission').selectOption({ index: 1 }); await page.getByRole('heading', { name: 'Research brief' }).waitFor();
await page.getByRole('button', { name: 'Mark mission completed' }).click(); await settle();
check('D2 mission cannot be completed while tasks are open', (await dbRows(page, 'missions'))[0].status === 'active' && await vis(page.getByText(/store task\(s\) are not completed yet/)));
await page.locator('tr', { hasText: 'Audit Store Alpha' }).getByRole('button', { name: 'Mark completed' }).click(); await settle();
await page.locator('tr', { hasText: 'Audit Store Beta' }).getByRole('button', { name: 'Mark completed' }).click(); await settle();
check('D3 tasks with observations can be completed', (await dbRows(page, 'tasks')).every((t) => t.status === 'completed'));
await page.getByRole('button', { name: 'Mark mission completed' }).click(); await settle();
check('D4 mission completes once every task is completed', (await dbRows(page, 'missions'))[0].status === 'completed');
await nav('Dashboard');
check('D5 dashboard shows 1 mission and 100% progress', /research missions\s*1/i.test(await page.locator('main').innerText()) && /100\s*%/.test(await page.locator('main').innerText()));

// ---- E. Edit observation, comparison, reports, CSV ----
await nav('Store Observations');
await page.locator('tbody tr', { hasText: 'Audit Store Alpha' }).getByRole('button', { name: /Edit/ }).click(); await settle();
await page.getByLabel('Price', { exact: false }).first().fill('160'); await page.getByRole('button', { name: /Save/ }).first().click(); await settle();
check('E1 observation edit is persisted', (await dbRows(page, 'observations')).some((o) => o.store_name === 'Audit Store Alpha' && o.price === 160));
await nav('Market Comparison');
await page.getByLabel('Mission').first().selectOption({ index: 1 }); await settle();
const cmp = await page.locator('main').innerText();
check('E2 comparison shows min 160, max 260 and average 196.67', /160/.test(cmp) && /260/.test(cmp) && /196\.67/.test(cmp), '');
check('E3 unit prices per 100 ml: 160/500 = 32, 260/1000 = 26', /JPY 32 per 100 ml/.test(cmp) && /JPY 26 per 100 ml/.test(cmp));
await nav('Reports');
const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('tr', { hasText: 'Audit Tea Check' }).getByRole('button', { name: 'Observations CSV' }).click()]);
await dl.saveAs(path.join(OUT, 'audit.csv'));
const csv = fs.readFileSync(path.join(OUT, 'audit.csv'), 'utf8');
check('E4 CSV contains the three observations', csv.trim().split('\r\n').length === 4, `${csv.trim().split('\r\n').length - 1} rows`);
await page.locator('tr', { hasText: 'Audit Tea Check' }).getByRole('link', { name: 'View / print' }).click(); await settle();
check('E5 report shows the mission, 10 sections and no demo banner', (await page.locator('article h2').count()) === 10 && (await page.getByText('DEMONSTRATION REPORT').count()) === 0 && (await page.getByText('Audit Tea Check').count()) >= 1);
check('E6 report includes the photo', (await page.locator('article img').count()) >= 1);
await page.emulateMedia({ media: 'print' });
check('E7 print layout hides navigation', !(await page.getByRole('navigation', { name: 'Main' }).isVisible().catch(() => false)));
await page.emulateMedia({ media: 'screen' });

// ---- F. Two tabs must not overwrite each other ----
const tab2 = await ctx.newPage(); await go('/', tab2);
await go('/missions/new', page);
await page.getByLabel('Mission title').fill('Audit Second Tab Mission'); await page.getByLabel('Company name').fill('Fictional Foods KK');
await page.getByLabel('Product category').fill('Snacks'); await page.getByLabel('Target city').fill('Kobe');
await page.getByLabel('Research objective').fill('Written in the first tab.'); await page.getByLabel('Target stores').fill('Audit Store Gamma');
await page.getByRole('button', { name: 'Create mission' }).click(); await settle();
await tab2.evaluate(() => { history.pushState({}, '', '/missions/new'); dispatchEvent(new PopStateEvent('popstate')); }); await tab2.getByLabel('Mission title').waitFor(); // in-app navigation: this tab still holds its old copy of the data
await tab2.getByLabel('Mission title').fill('Audit Stale Tab Mission'); await tab2.getByLabel('Company name').fill('Fictional Foods KK');
await tab2.getByLabel('Product category').fill('Snacks'); await tab2.getByLabel('Target city').fill('Nara');
await tab2.getByLabel('Research objective').fill('Written in the other tab.'); await tab2.getByLabel('Target stores').fill('Audit Store Delta');
await tab2.getByRole('button', { name: 'Create mission' }).click(); await settle(tab2);
const ms = await dbRows(page, 'missions');
check('F1 saving from a second tab keeps the first tab\'s records', ms.length === 3 && new Set(ms.map((m) => m.id)).size === 3, ms.map((m) => m.title).join(' | '));
await tab2.close();

// ---- G. Delete with cascade, persistence ----
await go('/missions');
await page.locator('li, tr, article', { hasText: 'Audit Second Tab Mission' }).first().getByRole('button', { name: 'Delete' }).click(); await yes(); await settle();
check('G1 delete asks for confirmation and removes the mission and its tasks', (await dbRows(page, 'missions')).length === 2 && !(await dbRows(page, 'tasks')).some((t) => t.store_name === 'Audit Store Gamma'));
await go('/missions');
await page.locator('li, tr, article', { hasText: 'Audit Tea Check' }).first().getByRole('button', { name: 'Delete' }).click(); await yes(); await settle();
check('G2 deleting a mission removes its observations, photos and binary data', (await dbRows(page, 'observations')).length === 0 && (await dbRows(page, 'photos')).length === 0 && (await dbRows(page, 'blobs')).length === 0);

// ---- H. Mobile viewport ----
const mp = await (await browser.newContext({ viewport: { width: 390, height: 800 } })).newPage();
await go('/missions/new', mp);
await mp.getByLabel('Mission title').fill('Phone Mission'); await mp.getByLabel('Company name').fill('Fictional Foods KK');
await mp.getByLabel('Product category').fill('Beverages'); await mp.getByLabel('Target city').fill('Kyoto');
await mp.getByLabel('Research objective').fill('Created on a phone-sized screen.'); await mp.getByLabel('Target stores').fill('Phone Store');
const b = mp.getByRole('button', { name: 'Create mission' }); await b.scrollIntoViewIfNeeded(); await b.click(); await settle(mp);
check('H1 mission can be created on a 390 px wide screen', await vis(mp.getByRole('heading', { name: 'Phone Mission' })));
check('H2 no horizontal overflow on the phone', (await mp.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 1);

// ---- I. Every page by direct link, desktop and phone, with demonstration data loaded ----
await go('/');
await page.getByRole('button', { name: 'Reload demonstration data' }).click(); await yes(); await settle();
check('I0 demonstration data can be reloaded', (await dbRows(page, 'observations')).length >= 64);
for (const [vw, pg] of [['desktop', page], ['phone', mp]]) {
  let ok = true; const bad = [];
  for (const route of ['/', '/missions', '/workspace', '/observations', '/comparison', '/evidence', '/reports', '/about', '/missions/new']) {
    await go(route, pg);
    const h = await pg.getByRole('heading', { level: 1 }).count();
    const over = await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (!h || over > 1) { ok = false; bad.push(`${route} h1=${h} overflow=${over}`); }
  }
  check(`I1 all pages open by direct link on ${vw} with a heading and no horizontal overflow`, ok, bad.join('; '));
}
await go('/missions/9999');
check('I2 an unknown mission shows a clear message, not a blank page', (await page.locator('main').innerText()).trim().length > 5);
await go('/nonexistent');
check('I3 an unknown address shows "Page not found"', await vis(page.getByText('Page not found.')));

check('Z no browser console or page errors', problems.length === 0, problems.slice(0, 3).join(' | '));
const fail = results.filter((r) => !r.ok);
console.log(`\n${results.length - fail.length} of ${results.length} checks passed`);
await browser.close();
process.exit(fail.length ? 1 : 0);
