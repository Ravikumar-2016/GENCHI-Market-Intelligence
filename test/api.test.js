import test from 'node:test';
import assert from 'node:assert/strict';
import { startApp as startServer, missionBody, obsBody, PNG } from './helpers.js';

const upload = (name, bytes, type, extra = {}) => {
  const fd = new FormData();
  fd.append('photos', new File([bytes], name, { type }));
  for (const [k, v] of Object.entries(extra)) fd.append(k, v);
  return fd;
};

test('mission create, read, update, delete', async () => {
  const s = await startServer();
  try {
    const bad = await s.call('POST', '/api/missions', { title: 'x' });
    assert.equal(bad.status, 422);
    assert.ok(bad.data.errors.title && bad.data.errors.company && bad.data.errors.target_stores && bad.data.errors.deadline);

    const c = await s.call('POST', '/api/missions', missionBody());
    assert.equal(c.status, 201);
    assert.equal(c.data.tasks_total, 2);
    assert.equal(c.data.progress_pct, 0);
    const id = c.data.id;

    const list = await s.call('GET', '/api/missions');
    assert.equal(list.data.length, 1);
    assert.equal((await s.call('GET', '/api/missions?q=tokyo')).data.length, 1);
    assert.equal((await s.call('GET', '/api/missions?q=nomatch')).data.length, 0);
    assert.equal((await s.call('GET', '/api/missions?status=draft')).data.length, 0);

    const d = await s.call('GET', `/api/missions/${id}`);
    assert.equal(d.data.tasks.length, 2);
    assert.equal(d.data.coverage.visitedCount, 0);

    const u = await s.call('PUT', `/api/missions/${id}`, missionBody({ title: 'Renamed scan', target_stores: 'Store A\nStore B\nStore C' }));
    assert.equal(u.status, 200);
    assert.equal(u.data.title, 'Renamed scan');
    assert.equal(u.data.tasks_total, 3);
    assert.equal((await s.call('PUT', `/api/missions/${id}`, missionBody({ title: '' }))).status, 422);

    assert.equal((await s.call('GET', '/api/missions/9999')).status, 404);
    assert.equal((await s.call('GET', '/api/missions/abc')).status, 404);
    assert.equal((await s.call('DELETE', `/api/missions/${id}`)).status, 200);
    assert.equal((await s.call('GET', `/api/missions/${id}`)).status, 404);
    assert.equal((await s.call('GET', '/api/missions')).data.length, 0);
  } finally { s.close(); }
});

test('observations: validation, creation links tasks, edit, delete', async () => {
  const s = await startServer();
  try {
    const m = (await s.call('POST', '/api/missions', missionBody())).data;
    const badPrice = await s.call('POST', '/api/observations', obsBody(m.id, { price: -5 }));
    assert.equal(badPrice.status, 422); assert.ok(badPrice.data.errors.price);
    assert.equal((await s.call('POST', '/api/observations', obsBody(m.id, { observed_on: '2099-01-01' }))).status, 422);
    assert.equal((await s.call('POST', '/api/observations', obsBody(m.id, { currency: 'ZZZ' }))).status, 422);
    assert.equal((await s.call('POST', '/api/observations', obsBody(99999))).status, 422);

    const o = await s.call('POST', '/api/observations', obsBody(m.id));
    assert.equal(o.status, 201);
    assert.ok(o.data.task_id);
    const detail = (await s.call('GET', `/api/missions/${m.id}`)).data;
    assert.equal(detail.tasks.find((t) => t.store_name === 'Store A').status, 'in_progress');
    assert.equal(detail.coverage.visitedCount, 1);

    const edit = await s.call('PUT', `/api/observations/${o.data.id}`, obsBody(m.id, { price: 175, store_name: 'Store B' }));
    assert.equal(edit.status, 200); assert.equal(edit.data.price, 175); assert.equal(edit.data.store_name, 'Store B');
    assert.notEqual(edit.data.task_id, o.data.task_id);

    // persisted
    assert.equal((await s.call('GET', `/api/observations/${o.data.id}`)).data.price, 175);
    assert.equal((await s.call('DELETE', `/api/observations/${o.data.id}`)).status, 200);
    assert.equal((await s.call('GET', `/api/observations/${o.data.id}`)).status, 404);
  } finally { s.close(); }
});

test('task completion and mission completion rules', async () => {
  const s = await startServer();
  try {
    const m = (await s.call('POST', '/api/missions', missionBody())).data;
    const tasks = (await s.call('GET', `/api/missions/${m.id}`)).data.tasks;
    const r1 = await s.call('PATCH', `/api/tasks/${tasks[0].id}`, { status: 'completed' });
    assert.equal(r1.status, 409); // no observation yet
    assert.equal((await s.call('PATCH', `/api/tasks/${tasks[0].id}`, { status: 'weird' })).status, 422);

    await s.call('POST', '/api/observations', obsBody(m.id, { store_name: tasks[0].store_name }));
    assert.equal((await s.call('PATCH', `/api/tasks/${tasks[0].id}`, { status: 'completed' })).status, 200);
    let mm = (await s.call('GET', `/api/missions/${m.id}`)).data;
    assert.equal(mm.progress_pct, 50);

    const early = await s.call('PATCH', `/api/missions/${m.id}/status`, { status: 'completed' });
    assert.equal(early.status, 409);

    await s.call('POST', '/api/observations', obsBody(m.id, { store_name: tasks[1].store_name }));
    await s.call('PATCH', `/api/tasks/${tasks[1].id}`, { status: 'completed' });
    const done = await s.call('PATCH', `/api/missions/${m.id}/status`, { status: 'completed' });
    assert.equal(done.status, 200); assert.equal(done.data.status, 'completed'); assert.equal(done.data.progress_pct, 100);
    // completed missions reject new observations
    assert.equal((await s.call('POST', '/api/observations', obsBody(m.id))).status, 409);
    // re-open a task lowers progress
    await s.call('PATCH', `/api/missions/${m.id}/status`, { status: 'active' });
    await s.call('PATCH', `/api/tasks/${tasks[1].id}`, { status: 'in_progress' });
    assert.equal((await s.call('GET', `/api/missions/${m.id}`)).data.progress_pct, 50);
  } finally { s.close(); }
});

test('observation filters and search', async () => {
  const s = await startServer();
  try {
    const m = (await s.call('POST', '/api/missions', missionBody())).data;
    await s.call('POST', '/api/observations', obsBody(m.id, { product_name: 'Green Tea', brand: 'Midori', store_name: 'Store A', stock: 'in_stock', observed_on: '2026-12-01' }));
    await s.call('POST', '/api/observations', obsBody(m.id, { product_name: 'Water 50%_off', brand: 'Kaze', store_name: 'Store B', stock: 'out_of_stock', observed_on: '2026-12-03', category: 'Water', promotion: 'half price' }));
    const q = (qs) => s.call('GET', `/api/observations?${qs}`).then((r) => r.data);
    assert.equal((await q('')).length, 2);
    assert.equal((await q('q=green')).length, 1);
    assert.equal((await q('q=half')).length, 1);
    assert.equal((await q('q=50%25_off')).length, 1);
    assert.equal((await q('q=%25')).length, 1); // % is matched literally (only the "50%_off" product), not as a wildcard
    assert.equal((await q('q=%25%25')).length, 0);
    assert.equal((await q('brand=kaze')).length, 1);
    assert.equal((await q('store=Store%20A')).length, 1);
    assert.equal((await q('category=water')).length, 1);
    assert.equal((await q('stock=out_of_stock')).length, 1);
    assert.equal((await q('from=2026-12-02')).length, 1);
    assert.equal((await q('to=2026-12-02')).length, 1);
    assert.equal((await q(`mission_id=${m.id}`)).length, 2);
    assert.equal((await q('mission_id=999')).length, 0);
    assert.equal((await q('q=%27%20OR%201%3D1%20--')).length, 0); // SQL injection attempt is just text
    assert.equal((await q('has_photo=0')).length, 2);
  } finally { s.close(); }
});

test('photo upload, validation, listing, caption, delete', async () => {
  const s = await startServer();
  try {
    const m = (await s.call('POST', '/api/missions', missionBody())).data;
    const o = (await s.call('POST', '/api/observations', obsBody(m.id))).data;

    const ok = await s.call('POST', `/api/observations/${o.id}/photos`, upload('shelf.png', PNG, 'image/png', { caption: 'Shelf label' }));
    assert.equal(ok.status, 201);
    assert.equal(ok.data.length, 1);
    const photoId = ok.data[0].id;
    assert.ok(ok.data[0].url.startsWith('blob:'));
    const stored = await s.storage.getBlob(photoId); // the binary data really is in IndexedDB
    assert.equal(stored.type, 'image/png'); assert.equal(stored.size, PNG.length);

    const fake = await s.call('POST', `/api/observations/${o.id}/photos`, upload('evil.png', Buffer.from('<?php echo 1;'), 'image/png'));
    assert.equal(fake.status, 400);
    const wrongType = await s.call('POST', `/api/observations/${o.id}/photos`, upload('doc.pdf', Buffer.from('%PDF-1.4'), 'application/pdf'));
    assert.equal(wrongType.status, 400);
    const svg = await s.call('POST', `/api/observations/${o.id}/photos`, upload('x.svg', Buffer.from('<svg onload=alert(1)/>'), 'image/svg+xml'));
    assert.equal(svg.status, 400);
    assert.equal((await s.call('POST', '/api/observations/9999/photos', upload('a.png', PNG, 'image/png'))).status, 404);
    assert.equal((await s.call('POST', `/api/observations/${o.id}/photos`, new FormData())).status, 400);
    const big = Buffer.concat([PNG, Buffer.alloc(5 * 1024 * 1024 + 10)]);
    assert.equal((await s.call('POST', `/api/observations/${o.id}/photos`, upload('big.png', big, 'image/png'))).status, 400);
    assert.equal(s.storage.state.photos.length, 1); // rejected uploads store nothing
    assert.equal(await s.storage.getBlob(photoId + 1), null);

    const list = (await s.call('GET', `/api/photos?mission_id=${m.id}`)).data;
    assert.equal(list.length, 1); assert.equal(list[0].product_name, 'Green Tea'); assert.ok(list[0].url.startsWith('blob:'));
    assert.equal((await s.call('GET', '/api/photos?q=shelf')).data.length, 1);
    assert.equal((await s.call('GET', '/api/photos?q=zzz')).data.length, 0);
    assert.equal((await s.call('GET', `/api/observations?has_photo=1`)).data.length, 1);

    const cap = await s.call('PATCH', `/api/photos/${ok.data[0].id}`, { caption: 'New caption' });
    assert.equal(cap.data.caption, 'New caption');

    const del = await s.call('DELETE', `/api/photos/${ok.data[0].id}`);
    assert.equal(del.status, 200); assert.equal(await s.storage.getBlob(photoId), null);

    // deleting an observation or mission removes its files
    const again = (await s.call('POST', `/api/observations/${o.id}/photos`, upload('b.png', PNG, 'image/png'))).data[0];
    await s.call('DELETE', `/api/missions/${m.id}`);
    assert.equal(await s.storage.getBlob(again.id), null);
    assert.equal(s.storage.state.photos.length, 0);
  } finally { s.close(); }
});

test('comments', async () => {
  const s = await startServer();
  try {
    const m = (await s.call('POST', '/api/missions', missionBody())).data;
    assert.equal((await s.call('POST', `/api/missions/${m.id}/comments`, { body: '' })).status, 422);
    const c = await s.call('POST', `/api/missions/${m.id}/comments`, { body: 'Shelf was empty', author: 'Aiko' });
    assert.equal(c.status, 201);
    assert.equal((await s.call('GET', `/api/missions/${m.id}/comments`)).data.length, 1);
    assert.equal((await s.call('POST', `/api/missions/${m.id}/comments`, { body: 'x', observation_id: 12345 })).status, 422);
    assert.equal((await s.call('DELETE', `/api/comments/${c.data.id}`)).status, 200);
    assert.equal((await s.call('GET', `/api/missions/${m.id}/comments`)).data.length, 0);
  } finally { s.close(); }
});

test('analytics endpoint, report, CSV exports', async () => {
  const s = await startServer();
  try {
    const m = (await s.call('POST', '/api/missions', missionBody())).data;
    const add = (o) => s.call('POST', '/api/observations', obsBody(m.id, o));
    await add({ store_name: 'Store A', price: 150 });
    await add({ store_name: 'Store B', price: 130, promotion: '=HYPERLINK("http://evil")' });
    await add({ store_name: 'Store A', product_name: 'Water', brand: 'Kaze', price: 100, stock: 'out_of_stock', pack_size: null, pack_unit: null });
    await s.call('POST', `/api/missions/${m.id}/comments`, { body: 'Worker note here' });

    const a = (await s.call('GET', `/api/analytics?mission_id=${m.id}`)).data;
    assert.equal(a.priceStats.min, 100); assert.equal(a.priceStats.max, 150); assert.equal(a.priceStats.avg, 126.67);
    assert.equal(a.coverage.visitedCount, 2);
    assert.equal(a.availability.availablePct, 66.7);
    assert.equal((await s.call('GET', `/api/analytics?mission_id=${m.id}&brand=Kaze`)).data.totals.observations, 1);

    const r = (await s.call('GET', `/api/reports/${m.id}`)).data;
    assert.ok(r.findings.some((f) => f.includes('2 of 2 target stores')));
    assert.ok(r.findings.some((f) => f.includes('Largest price difference: Green Tea') && f.includes('15.4%')));
    assert.ok(r.findings.some((f) => f.includes('Out of stock: Water at Store A')));
    assert.ok(r.limitations.some((l) => l.includes('no packaging size') && l.startsWith('1 ')));
    assert.equal(r.workerObservations.comments.length, 1);
    assert.ok(!r.limitations.some((l) => l.startsWith('DEMONSTRATION')));
    assert.equal((await s.call('GET', '/api/reports/9999')).status, 404);

    const csv = await s.call('GET', `/api/reports/${m.id}/observations.csv`);
    assert.equal(csv.status, 200);
    assert.equal(csv.csv.filename, `mission-${m.id}-observations.csv`);
    assert.ok(csv.data.startsWith('﻿')); // BOM so Excel reads Japanese text
    const lines = csv.data.trim().split('\r\n');
    assert.equal(lines.length, 4); // header + 3
    assert.ok(csv.data.includes(`"'=HYPERLINK(""http://evil"")"`)); // formula neutralised
    const cmp = await s.call('GET', `/api/reports/${m.id}/comparison.csv`);
    assert.equal(cmp.status, 200); assert.ok(cmp.data.includes('Green Tea'));

    const empty = (await s.call('POST', '/api/missions', missionBody({ title: 'Empty mission' }))).data;
    const er = (await s.call('GET', `/api/reports/${empty.id}`)).data;
    assert.ok(er.findings[0].startsWith('No observations'));
  } finally { s.close(); }
});

test('dashboard totals', async () => {
  const s = await startServer();
  try {
    const m = (await s.call('POST', '/api/missions', missionBody())).data;
    await s.call('POST', '/api/missions', missionBody({ title: 'Second scan', status: 'draft' }));
    await s.call('POST', '/api/observations', obsBody(m.id));
    await s.call('POST', '/api/observations', obsBody(m.id, { store_name: 'Store B', product_name: 'Other' }));
    const d = (await s.call('GET', '/api/dashboard')).data;
    assert.equal(d.totals.missions, 2); assert.equal(d.totals.active, 1);
    assert.equal(d.totals.storesSurveyed, 2); assert.equal(d.totals.productsRecorded, 2); assert.equal(d.totals.distinctProducts, 2);
    assert.equal(d.missionsByStatus.find((x) => x.name === 'draft').count, 1);
    assert.ok(d.recent.length >= 3);
  } finally { s.close(); }
});

test('data persists after closing and reopening the browser database', async () => {
  let s = await startServer();
  const name = s.name;
  const m = (await s.call('POST', '/api/missions', missionBody({ title: 'Persistent mission' }))).data;
  const o = (await s.call('POST', '/api/observations', obsBody(m.id))).data;
  await s.call('POST', `/api/observations/${o.id}/photos`, upload('shelf.png', PNG, 'image/png'));
  s.close();
  s = await startServer(name); // same IndexedDB name = same browser profile
  try {
    const list = (await s.call('GET', '/api/missions')).data;
    assert.equal(list.length, 1); assert.equal(list[0].title, 'Persistent mission'); assert.equal(list[0].observation_count, 1);
    const photos = (await s.call('GET', '/api/photos')).data;
    assert.equal(photos.length, 1); assert.ok(photos[0].url.startsWith('blob:'));
    // ids keep counting upward after a reload
    const next = (await s.call('POST', '/api/missions', missionBody({ title: 'Second' }))).data;
    assert.ok(next.id > m.id);
  } finally { s.close(); }
});

test('demo data loads on first visit, is flagged as demo and can be reloaded or removed', async () => {
  const s = await startServer();
  try {
    await s.api.ensureDemo();
    const missions = (await s.call('GET', '/api/missions')).data;
    assert.equal(missions.length, 3);
    assert.ok(missions.every((x) => x.is_demo === 1 && x.title.startsWith('DEMO')));
    const obs = (await s.call('GET', '/api/observations')).data;
    assert.equal(obs.length, 64);
    const bev = missions.find((x) => x.category === 'Beverages');
    const rep = (await s.call('GET', `/api/reports/${bev.id}`)).data;
    assert.ok(rep.limitations[0].startsWith('DEMONSTRATION DATA'));
    assert.equal(rep.coverage.visitedPct, 100);
    assert.ok(rep.photoCount > 0);
    const photos = (await s.call('GET', '/api/photos')).data;
    assert.equal(photos.length, 20);
    assert.ok(photos[0].url.startsWith('blob:'));
    assert.equal((await s.storage.getBlob(photos[0].id)).type, 'image/svg+xml');

    await s.api.ensureDemo(); // second visit: not loaded twice
    assert.equal((await s.call('GET', '/api/missions')).data.length, 3);
    await s.api.reloadDemo(); // reload does not duplicate
    assert.equal((await s.call('GET', '/api/missions')).data.length, 3);
    assert.equal((await s.call('GET', '/api/photos')).data.length, 20);

    // user-created data survives a demo reload and a demo removal
    const own = (await s.call('POST', '/api/missions', missionBody({ title: 'My own mission' }))).data;
    await s.call('POST', '/api/observations', obsBody(own.id));
    await s.api.reloadDemo();
    assert.equal((await s.call('GET', '/api/missions')).data.length, 4);
    await s.api.removeDemo();
    const left = (await s.call('GET', '/api/missions')).data;
    assert.equal(left.length, 1); assert.equal(left[0].title, 'My own mission');
    assert.equal((await s.call('GET', '/api/photos')).data.length, 0);
    await s.api.ensureDemo(); // removed demo data is not silently brought back
    assert.equal((await s.call('GET', '/api/missions')).data.length, 1);
  } finally { s.close(); }
});

test('malformed requests', async () => {
  const s = await startServer();
  try {
    assert.equal((await s.call('POST', '/api/missions', undefined)).status, 422);
    assert.equal((await s.call('POST', '/api/missions', 'not an object')).status, 422);
    assert.equal((await s.call('GET', '/api/nothing')).status, 404);
    assert.equal((await s.call('DELETE', '/api/missions/-1')).status, 404);
    assert.equal((await s.call('PATCH', '/api/missions/1/status', { status: 'x' })).status, 404);
  } finally { s.close(); }
});

test('duplicate protection: mission titles and near-identical observations', async () => {
  const s = await startServer();
  try {
    const m = (await s.call('POST', '/api/missions', missionBody())).data;
    const dupMission = await s.call('POST', '/api/missions', missionBody({ title: '  tea PRICE scan ' }));
    assert.equal(dupMission.status, 422); assert.ok(dupMission.data.errors.title);
    assert.equal((await s.call('POST', '/api/missions', missionBody({ company: 'Other Co' }))).status, 201); // same title, different company is allowed
    const other = (await s.call('POST', '/api/missions', missionBody({ title: 'Another scan' }))).data;
    assert.equal((await s.call('PUT', `/api/missions/${other.id}`, missionBody({ title: 'Tea price scan' }))).status, 422);

    assert.equal((await s.call('POST', '/api/observations', obsBody(m.id))).status, 201);
    const dup = await s.call('POST', '/api/observations', obsBody(m.id, { store_name: 'store a', price: 160 }));
    assert.equal(dup.status, 409); assert.equal(dup.data.errors.duplicate, 'true');
    assert.equal((await s.call('GET', `/api/observations?mission_id=${m.id}`)).data.length, 1); // nothing was saved
    assert.equal((await s.call('POST', '/api/observations', { ...obsBody(m.id, { price: 160 }), allow_duplicate: true })).status, 201);
    // a different date or pack size is not a duplicate
    assert.equal((await s.call('POST', '/api/observations', obsBody(m.id, { observed_on: '2026-12-02' }))).status, 201);
    assert.equal((await s.call('POST', '/api/observations', obsBody(m.id, { pack_size: 600 }))).status, 201);
  } finally { s.close(); }
});

test('report executive summary is computed from the data', async () => {
  const s = await startServer();
  try {
    const empty = (await s.call('POST', '/api/missions', missionBody({ title: 'Empty' }))).data;
    const e = (await s.call('GET', `/api/reports/${empty.id}`)).data;
    assert.deepEqual(e.summary.highlights, []);
    const m = (await s.call('POST', '/api/missions', missionBody())).data;
    await s.call('POST', '/api/observations', obsBody(m.id, { price: 150 }));
    await s.call('POST', '/api/observations', obsBody(m.id, { store_name: 'Store B', price: 130, stock: 'out_of_stock' }));
    const r = (await s.call('GET', `/api/reports/${m.id}`)).data;
    const h = Object.fromEntries(r.summary.highlights.map((x) => [x.label, x.value]));
    assert.equal(h.Observations, '2'); assert.equal(h['Stores covered'], '2 / 2'); assert.equal(h['Price range'], 'JPY 130 - JPY 150');
    assert.equal(h.Availability, '50%'); assert.equal(h['Average price'], 'JPY 140');
    assert.ok(r.summary.headline.includes('2 observations') && r.summary.headline.includes('Tea price scan'));
  } finally { s.close(); }
});

test('two open tabs (two API instances on one database) never overwrite each other', async () => {
  const tabA = await startServer();
  const tabB = await startServer(tabA.name); // same database name = second tab of the same browser
  try {
    const a = await tabA.call('POST', '/api/missions', missionBody({ title: 'Created in tab A' }));
    assert.equal(a.status, 201);
    // tabB still holds its old, empty copy but must see tab A's record before it changes anything
    const b = await tabB.call('POST', '/api/missions', missionBody({ title: 'Created in tab B', company: 'Other Co' }));
    assert.equal(b.status, 201);
    assert.notEqual(a.data.id, b.data.id);
    const fresh = await startServer(tabA.name);
    const titles = (await fresh.call('GET', '/api/missions')).data.map((m) => m.title).sort();
    assert.deepEqual(titles, ['Created in tab A', 'Created in tab B']);
    fresh.close();
  } finally { tabA.close(); tabB.close(); }
});

test('calls are processed one at a time, so a double submit creates one mission and one refusal', async () => {
  const s = await startServer();
  try {
    const [r1, r2] = await Promise.all([s.call('POST', '/api/missions', missionBody()), s.call('POST', '/api/missions', missionBody())]);
    assert.deepEqual([r1.status, r2.status].sort(), [201, 422]);
    assert.equal((await s.call('GET', '/api/missions')).data.length, 1);
  } finally { s.close(); }
});
