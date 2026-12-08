import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const BASE = process.env.BASE || 'http://127.0.0.1:4173';
const OUT = path.resolve('out');
fs.mkdirSync(OUT, { recursive: true });
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
fs.writeFileSync(path.join(OUT, 'shelf.png'), PNG);
fs.writeFileSync(path.join(OUT, 'fake.png'), 'not an image at all');

const results = [];
const check = (name, ok, extra = '') => { results.push({ name, ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ` (${extra})` : ''}`); };

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
const page = await ctx.newPage();
const problems = [];
page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
page.on('console', (m) => { if (m.type() === "error" && !/status of 4(00|09|22)/.test(m.text())) problems.push(`console: ${m.text()}`); });
page.on('dialog', (d) => d.accept());
const yes = async () => { await page.getByTestId('confirm-yes').click(); };

const dbRows = (table) => page.evaluate((t) => new Promise((res, rej) => {
  const r = indexedDB.open('genchi-market-intelligence');
  r.onerror = () => rej(r.error);
  r.onsuccess = () => { const db = r.result; const q = db.transaction(t).objectStore(t).getAll(); q.onsuccess = () => { db.close(); res(q.result); }; q.onerror = () => rej(q.error); };
}), table);

const settle = async () => { await page.waitForLoadState("networkidle"); await page.waitForTimeout(400); };
const vis = (l) => l.waitFor({ state: "visible", timeout: 4000 }).then(() => true).catch(() => false);
const go = async (p) => { await page.goto(BASE + p); await settle(); };
const nav = async (label) => { await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: label }).click(); await settle(); };

// 1 Dashboard
await go('/');
check('Dashboard heading', await vis(page.getByRole('heading', { name: 'Dashboard' })));
const mainText = await page.locator('main').innerText();
check('Dashboard shows 3 demo missions', /research missions\s*3/i.test(mainText), mainText.slice(0, 70).split('\n').join(' | '));
check('Dashboard charts rendered', (await page.locator('.recharts-wrapper').count()) >= 3, `${await page.locator('.recharts-wrapper').count()} charts`);
await page.screenshot({ path: path.join(OUT, 'dashboard.png'), fullPage: true });

await page.keyboard.press('Tab');
check('Keyboard: first Tab stop is the skip link', (await page.evaluate(() => document.activeElement?.textContent || '')).includes('Skip to main content'));
// 2 Navigate every page
for (const [label, heading] of [['Research Missions', 'Research Missions'], ['KUROKO Workspace', 'KUROKO Workspace'], ['Store Observations', 'Store Observations'], ['Market Comparison', 'Market Comparison'], ['Evidence', 'Evidence'], ['Reports', 'Reports'], ['Dashboard', 'Dashboard']]) {
  await nav(label);
  check(`Navigate to ${label}`, await vis(page.getByRole('heading', { name: heading, exact: true }).first()));
}

// 3 Mission create with validation
await nav('Research Missions');
await page.getByRole('link', { name: 'New mission' }).click();
await page.getByRole('button', { name: 'Create mission' }).click();
await settle();
check('Empty mission form shows validation errors', (await page.getByRole('alert').count()) >= 5, `${await page.getByRole('alert').count()} messages`);
await page.getByLabel('Mission title').fill('E2E Snack Scan');
await page.getByLabel('Company name').fill('E2E Company');
await page.getByLabel('Product category').fill('Snacks');
await page.getByLabel('Target city').fill('Nagoya');
await page.getByLabel('Deadline').fill('2026-12-30');
await page.getByLabel('Mission status').selectOption('active');
await page.getByLabel('Research objective').fill('Compare snack prices in two stores.');
await page.getByLabel('Target stores').fill('E2E Store One\nE2E Store Two');
await page.getByLabel('Research instructions').fill('Record price and stock.');
await page.getByRole('button', { name: 'Create mission' }).click();
await page.waitForURL(/\/missions\/\d+$/);
check('Mission created and detail page shown', await vis(page.getByRole('heading', { name: 'E2E Snack Scan' })));
check('Two store tasks created', (await page.locator('text=E2E Store One').count()) >= 1 && (await page.locator('text=E2E Store Two').count()) >= 1);
const missionUrl = page.url();

// edit
await page.getByRole('link', { name: 'Edit' }).click();
await page.getByLabel('Mission title').fill('E2E Snack Scan (edited)');
await page.getByRole('button', { name: 'Save changes' }).click();
await page.waitForURL(/\/missions\/\d+$/);
check('Mission edit saved', await vis(page.getByRole('heading', { name: 'E2E Snack Scan (edited)' })));

// 4 KUROKO workspace
await nav('KUROKO Workspace');
await page.getByLabel('Research mission').selectOption({ label: 'E2E Snack Scan (edited) (active)' });
await page.getByRole("heading", { name: "Research brief" }).waitFor();
check('Workspace shows instructions', await vis(page.getByText('Record price and stock.')));
await page.getByLabel('Store name').fill('E2E Store One');
await page.getByLabel('Product name').fill('Test Crackers');
await page.getByLabel('Brand').fill('TestBrand');
await page.getByLabel('Price', { exact: false }).first().fill('-5');
await page.getByRole('button', { name: 'Save observation' }).click();
check('Negative price rejected with message', await vis(page.getByText('Price cannot be negative.')));
await page.getByLabel('Price', { exact: false }).first().fill('198');
await page.getByLabel('Packaging size').fill('85');
await page.getByLabel(/^Unit/).selectOption('g');
await page.getByLabel('Promotional offer').fill('2 for 300 JPY');
await page.getByLabel('Choose photographs').setInputFiles(path.join(OUT, 'shelf.png'));
await page.getByRole('button', { name: 'Save observation' }).click();
await page.getByText('Saved: Test Crackers at E2E Store One.').waitFor();
check('Observation with photo saved', true);
// photo uploaded?
const obsAll = await dbRows('observations'); const phAll = await dbRows('photos'); const blobs = await dbRows('blobs');
const testObs = obsAll.find((o) => o.product_name === 'Test Crackers');
check('Photo stored in IndexedDB and linked to observation', !!testObs && phAll.filter((p) => p.observation_id === testObs.id).length === 1 && blobs.length === phAll.length && blobs.some((b) => b.mime === 'image/png'));
// duplicate protection
const countBefore = (await dbRows('observations')).length;
await page.getByLabel('Product name').fill('Test Crackers');
await page.getByLabel('Brand').fill('TestBrand');
await page.getByLabel('Price', { exact: false }).first().fill('199');
await page.getByLabel('Packaging size').fill('85');
await page.getByLabel(/^Unit/).selectOption('g');
await page.getByRole('button', { name: 'Save observation' }).click();
check('Near-identical observation triggers a duplicate warning', await vis(page.getByRole('button', { name: 'Save anyway' })));
check('Duplicate was not saved', (await dbRows('observations')).length === countBefore);
await page.getByRole('button', { name: 'Cancel' }).first().click();
check('Duplicate warning can be dismissed', !(await page.getByRole('button', { name: 'Save anyway' }).isVisible().catch(() => false)));
// fake upload
await page.getByLabel('Product name').fill('Fake Photo Product');
await page.getByLabel('Brand').fill('TestBrand');
await page.getByLabel('Price', { exact: false }).first().fill('100');
await page.getByLabel('Choose photographs').setInputFiles(path.join(OUT, 'fake.png'));
await page.getByRole('button', { name: 'Save observation' }).click();
await page.getByText(/photo upload failed/i).waitFor();
check('Fake image upload rejected with message', true);

// task completion
const taskRow = page.locator('tr', { hasText: 'E2E Store Two' });
await taskRow.getByRole('button', { name: 'Mark completed' }).click();
check('Cannot complete task without observation (message)', await vis(page.getByText(/Record at least one observation/)));
await page.locator('tr', { hasText: 'E2E Store One' }).getByRole('button', { name: 'Mark completed' }).click();
await page.waitForLoadState('networkidle');
check('Task marked completed', await vis(page.locator('tr', { hasText: 'E2E Store One' }).getByText('completed').first()));
await page.getByRole('button', { name: 'Mark mission completed' }).click();
check('Mission cannot complete while tasks open (message)', await vis(page.getByText(/store task\(s\) are not completed yet/)));

// comment
await page.getByLabel('Comment').fill('Shelf was tidy.');
await page.getByRole('button', { name: 'Add comment' }).click();
await page.getByText('Shelf was tidy.').waitFor();
check('Comment added', true);

// 5 Observations page: search, edit, delete
await nav('Store Observations');
await page.getByLabel('Search observations').fill('Test Crackers');
await page.waitForLoadState('networkidle');
await page.getByText('1 observations').waitFor();
check('Search narrows observations', (await page.locator('tbody tr').count()) === 1);
await page.getByRole('button', { name: 'Edit' }).click();
await page.getByRole('dialog').getByLabel('Price').first().fill('205');
await page.getByRole('button', { name: 'Save changes' }).click();
await page.getByText('Observation saved.').waitFor(); await settle();
const edited = (await dbRows('observations')).filter((o) => o.product_name === 'Test Crackers');
check('Observation edit persisted (IndexedDB)', edited.length === 1 && edited[0].price === 205, `price ${edited[0]?.price}`);
check('Observation edit shown in table', (await page.locator('tbody tr').first().innerText()).includes('205'));
await page.getByLabel('Search observations').fill('');
await page.getByLabel('Stock').selectOption('out_of_stock');
await settle();
check('Stock filter works', (await page.locator('tbody tr').count()) >= 1 && !(await page.locator('tbody').innerText()).includes('Test Crackers'));
await page.getByRole('button', { name: 'Clear filters' }).click();

// 6 Evidence
await nav('Evidence');
check('Evidence gallery lists photos', (await page.locator('ul img').count()) >= 20, `${await page.locator('ul img').count()} images`);
await page.getByLabel('Search photos').fill('Test Crackers');
await settle();
check('Photo search works', (await page.locator('ul img').count()) === 1);
await page.screenshot({ path: path.join(OUT, 'evidence.png'), fullPage: true });
await page.getByRole('button', { name: 'Delete' }).first().click(); await yes();
await page.locator('ul img').first().waitFor({ state: 'detached', timeout: 5000 }).catch(() => undefined);
await page.waitForLoadState('networkidle'); await page.waitForTimeout(500);
check('Photo deleted from IndexedDB', !(await dbRows('photos')).some((p) => p.original_name === 'shelf.png') && (await dbRows('blobs')).length === (await dbRows('photos')).length);

// 7 Comparison
await nav('Market Comparison');
await page.getByLabel('Mission').first().selectOption({ label: 'DEMO: Ready-to-Drink Tea and Water Scan' });
await page.waitForLoadState('networkidle');
check('Comparison shows price figures', (await vis(page.getByText('Minimum price'))) && (await vis(page.getByText('JPY 87', { exact: false }).first())));
check('Comparison charts rendered', (await page.locator('.recharts-wrapper').count()) >= 3);
check('Comparison product table', (await page.getByText('Kaze Mineral Water').count()) >= 1);
await page.getByLabel('Search products').fill('cola');
check('Product search filters table', (await page.locator('table').first().locator('tbody tr').count()) === 1);
await page.screenshot({ path: path.join(OUT, 'comparison.png'), fullPage: true });

// 8 Reports, CSV, print
await nav('Reports');
const row = page.locator('tr', { hasText: 'Ready-to-Drink' });
const [dl] = await Promise.all([page.waitForEvent('download'), row.getByRole('button', { name: 'Observations CSV' }).click()]);
const csvPath = path.join(OUT, 'obs.csv'); await dl.saveAs(csvPath);
const csv = fs.readFileSync(csvPath, 'utf8');
check('CSV downloads with all rows', csv.trim().split('\r\n').length === 33, `${csv.trim().split('\r\n').length - 1} data rows`);
await row.getByRole('link', { name: 'View / print' }).click();
await page.getByRole('heading', { name: 'Key findings (generated by predefined rules)', exact: false }).waitFor({ timeout: 10000 }).catch(() => undefined);
await page.waitForLoadState('networkidle');
const headings = await page.locator('article h2').allInnerTexts();
check('Report has all 10 sections', headings.length === 10, headings.map((h) => h.split('.')[0]).join(','));
check('Report shows demo banner', await vis(page.getByText('DEMONSTRATION REPORT')));
check('Report has an executive summary with key figures', (await page.getByText('Executive summary').count()) >= 1 && (await page.locator('article dl').count()) >= 1);
check('Report findings present', (await page.locator('article ul').first().innerText()).length > 50 && (await page.getByText('Largest price difference').count()) === 1);
await page.screenshot({ path: path.join(OUT, 'report.png'), fullPage: true });
await page.emulateMedia({ media: 'print' });
check('Print view hides navigation', !(await vis(page.getByRole('navigation', { name: 'Main' }))));
check('Print view hides toolbar buttons', !(await vis(page.getByRole('button', { name: 'Print / save as PDF' }))));
await page.pdf({ path: path.join(OUT, 'report.pdf'), format: 'A4' });
check('Report exports to PDF via browser print', fs.statSync(path.join(OUT, 'report.pdf')).size > 20000, `${fs.statSync(path.join(OUT, 'report.pdf')).size} bytes`);
await page.emulateMedia({ media: 'screen' });

// 9 Delete E2E mission
await go('/missions');
await page.getByLabel('Search missions').fill('E2E Snack');
await settle();
await page.getByRole('button', { name: 'Delete' }).click(); await yes();
await page.waitForLoadState('networkidle');
check('Mission deleted via UI', !(await dbRows('missions')).some((m) => /E2E/.test(m.title)));

// 9b Persistence and demonstration-data controls
await go('/observations');
const beforeReload = (await dbRows('observations')).length;
await page.reload(); await settle();
check('Data persists after page reload', beforeReload === 64 && (await dbRows('observations')).length === 64 && (await page.locator('tbody tr').count()) > 10, `${beforeReload} observations`);
await go('/');
await page.getByRole('button', { name: 'Remove demonstration data' }).click(); await yes(); await settle();
check('Remove demonstration data empties the app', (await dbRows('missions')).length === 0 && (await dbRows('blobs')).length === 0);
await page.reload(); await settle();
check('Removed demo data is not silently reloaded', (await dbRows('missions')).length === 0);
await page.getByRole('button', { name: 'Reload demonstration data' }).click(); await yes(); await settle();
check('Reload demonstration data restores 3 missions, 64 observations, 20 photos', (await dbRows('missions')).length === 3 && (await dbRows('observations')).length === 64 && (await dbRows('blobs')).length === 20);

// 10 Mobile
const mobile = await browser.newContext({ viewport: { width: 390, height: 800 } });
const mp = await mobile.newPage();
await mp.goto(BASE + '/missions'); await mp.waitForLoadState('networkidle');
check('Mobile shows menu button', await vis(mp.getByRole('button', { name: 'Toggle navigation' })));
await mp.getByRole('button', { name: 'Toggle navigation' }).click();
check('Mobile menu opens', await vis(mp.getByRole('link', { name: 'Reports' })));
const overflow = await mp.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
check('No horizontal page overflow on mobile', overflow <= 1, `overflow ${overflow}px`);
await mp.screenshot({ path: path.join(OUT, 'mobile.png') });

check('No browser console or page errors', problems.length === 0, problems.slice(0, 3).join(' | '));
await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
