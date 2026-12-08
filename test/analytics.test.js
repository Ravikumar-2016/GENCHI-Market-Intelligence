import test from 'node:test';
import assert from 'node:assert/strict';
import { unitPrice, median, computeAnalytics, computeCoverage } from '../src/lib/analytics.js';
import { toCsv, csvCell } from '../src/lib/csv.js';
import { validateObservation, validateMission, isValidDate } from '../src/lib/validate.js';

const ob = (id, product, brand, store, price, stock, size, unit, extra = {}) => ({
  id, product_name: product, brand, store_name: store, store_location: '', category: 'Beverages', price, currency: 'JPY',
  pack_size: size, pack_unit: unit, stock, promotion: '', ...extra,
});
// Expected values below were calculated by hand, independently of the code under test.
const DATA = [
  ob(1, 'Tea', 'Midori', 'S1', 150, 'in_stock', 500, 'ml'),
  ob(2, 'Tea', 'Midori', 'S2', 130, 'in_stock', 500, 'ml'),
  ob(3, 'Tea', 'Midori', 'S3', 170, 'out_of_stock', 500, 'ml'),
  ob(4, 'Water', 'Kaze', 'S1', 100, 'low_stock', 500, 'ml', { promotion: '2 for 150' }),
  ob(5, 'Water', 'Kaze', 'S2', 110, 'in_stock', 1, 'l'),
];

test('unit price conversions', () => {
  assert.deepEqual(unitPrice(150, 500, 'ml'), { value: 30, unit: 'per 100 ml' });
  assert.deepEqual(unitPrice(110, 1, 'l'), { value: 11, unit: 'per 100 ml' });
  assert.equal(unitPrice(200, 85, 'g').unit, 'per 100 g');
  assert.ok(Math.abs(unitPrice(200, 85, 'g').value - 235.294117) < 1e-4);
  assert.ok(Math.abs(unitPrice(500, 0.5, 'kg').value - 100) < 1e-9); // 500 JPY per 500 g = 100 per 100 g
  assert.deepEqual(unitPrice(328, 8, 'pcs'), { value: 41, unit: 'per piece' });
  assert.equal(unitPrice(100, null, 'g'), null);
  assert.equal(unitPrice(100, 0, 'g'), null);
});

test('median', () => {
  assert.equal(median([]), null);
  assert.equal(median([5]), 5);
  assert.equal(median([3, 1, 2]), 2);
  assert.equal(median([4, 1, 3, 2]), 2.5);
});

test('price statistics, availability, categories', () => {
  const a = computeAnalytics(DATA);
  assert.equal(a.currency, 'JPY');
  assert.equal(a.priceStats.min, 100);
  assert.equal(a.priceStats.max, 170);
  assert.equal(a.priceStats.avg, 132);
  assert.equal(a.priceStats.median, 130);
  assert.equal(a.availability.availablePct, 80);
  assert.equal(a.availability.outOfStock, 1);
  assert.equal(a.totals.observations, 5);
  assert.equal(a.totals.stores, 3);
  assert.equal(a.totals.brands, 2);
  assert.equal(a.totals.distinctProducts, 2);
  assert.equal(a.totals.promotions, 1);
  assert.deepEqual(a.categoryDistribution, [{ name: 'Beverages', count: 5 }]);
});

test('product, brand, store comparison and price index', () => {
  const a = computeAnalytics(DATA);
  const tea = a.products.find((p) => p.product_name === 'Tea');
  assert.equal(tea.min, 130); assert.equal(tea.max, 170); assert.equal(tea.avg, 150);
  assert.equal(tea.spreadPct, 30.8); // (170-130)/130 = 30.769...
  assert.equal(tea.cheapestStore, 'S2'); assert.equal(tea.mostExpensiveStore, 'S3');
  const water = a.products.find((p) => p.product_name === 'Water');
  assert.equal(water.spreadPct, 10);
  assert.equal(a.products[0].product_name, 'Tea'); // sorted by spread desc

  const midori = a.brands.find((b) => b.brand === 'Midori');
  assert.equal(midori.avgPrice, 150); assert.equal(midori.availabilityPct, 66.7);
  const kaze = a.brands.find((b) => b.brand === 'Kaze');
  assert.equal(kaze.avgPrice, 105); assert.equal(kaze.availabilityPct, 100); assert.equal(kaze.promotions, 1);

  const idx = Object.fromEntries(a.storeIndex.map((s) => [s.store, s.index]));
  assert.deepEqual(idx, { S2: 95.7, S1: 97.6, S3: 113.3 });
  assert.equal(a.storeIndex[0].store, 'S2');
  const s1 = a.stores.find((s) => s.store === 'S1');
  assert.equal(s1.avgPrice, 125); assert.equal(s1.availabilityPct, 100);
  const s3 = a.stores.find((s) => s.store === 'S3');
  assert.equal(s3.availabilityPct, 0); assert.equal(s3.outOfStock, 1);
});

test('unit price ranking', () => {
  const a = computeAnalytics(DATA);
  const per100ml = a.unitRows.filter((r) => r.unitLabel === 'per 100 ml').map((r) => r.unitPrice);
  assert.deepEqual(per100ml, [11, 20, 26, 30, 34]); // 110/1000ml, 100/500, 130/500, 150/500, 170/500 (x100)
});

test('mixed currencies are never averaged together', () => {
  const mixed = [...DATA, ob(6, 'Tea', 'Midori', 'S4', 5, 'in_stock', 500, 'ml', { currency: 'USD' })];
  const jpy = computeAnalytics(mixed);
  assert.equal(jpy.currency, 'JPY'); assert.equal(jpy.priceStats.avg, 132);
  const usd = computeAnalytics(mixed, { currency: 'USD' });
  assert.equal(usd.priceStats.avg, 5); assert.equal(usd.priceStats.count, 1);
  assert.deepEqual(jpy.currencies, ['JPY', 'USD']);
});

test('empty data does not crash', () => {
  const a = computeAnalytics([]);
  assert.equal(a.priceStats, null); assert.equal(a.availability.availablePct, null); assert.equal(a.totals.observations, 0);
});

test('coverage', () => {
  const tasks = [{ status: 'completed' }, { status: 'pending' }, { status: 'in_progress' }, { status: 'pending' }];
  const c = computeCoverage(['A', 'B', 'C', 'D'], tasks, [{ store_name: 'a' }, { store_name: 'B' }, { store_name: 'Z' }]);
  assert.equal(c.visitedCount, 2); assert.equal(c.visitedPct, 50);
  assert.deepEqual(c.notVisited, ['C', 'D']); assert.deepEqual(c.extraStores, ['Z']);
  assert.equal(c.progressPct, 25);
});

test('csv escaping and formula protection', () => {
  assert.equal(csvCell('a,b'), '"a,b"');
  assert.equal(csvCell('say "hi"'), '"say ""hi"""');
  assert.equal(csvCell('=SUM(A1)'), "'=SUM(A1)");
  assert.equal(csvCell('@cmd'), "'@cmd");
  assert.equal(csvCell(-5), '-5');
  assert.equal(csvCell(null), '');
  const out = toCsv([{ label: 'N', key: 'n' }], [{ n: '日本語' }]);
  assert.ok(out.startsWith('﻿')); assert.ok(out.includes('日本語'));
});

test('validators', () => {
  assert.ok(isValidDate('2026-12-31')); assert.ok(!isValidDate('2026-02-30')); assert.ok(!isValidDate('12/31/2026'));
  const good = { mission_id: 1, store_name: 'S', product_name: 'P', brand: 'B', category: 'C', price: 100, observed_on: '2026-12-01' };
  assert.deepEqual(validateObservation(good).errors, {});
  assert.ok(validateObservation({ ...good, price: -1 }).errors.price);
  assert.ok(validateObservation({ ...good, price: 'abc' }).errors.price);
  assert.ok(validateObservation({ ...good, price: '' }).errors.price);
  assert.ok(validateObservation({ ...good, currency: 'XXX' }).errors.currency);
  assert.ok(validateObservation({ ...good, pack_size: 5 }).errors.pack_unit);
  assert.ok(validateObservation({ ...good, pack_unit: 'g' }).errors.pack_size);
  assert.ok(validateObservation({ ...good, pack_size: -2, pack_unit: 'g' }).errors.pack_size);
  assert.ok(validateObservation({ ...good, observed_on: '2099-01-01' }).errors.observed_on);
  assert.ok(validateObservation({ ...good, stock: 'plenty' }).errors.stock);
  assert.ok(validateObservation({ ...good, product_name: '  ' }).errors.product_name);
  const m = validateMission({ title: 'ab', company: '', objective: 'short', country: 'J', city: '', category: '', deadline: 'x', target_stores: '' });
  for (const f of ['title', 'company', 'objective', 'country', 'city', 'category', 'deadline', 'target_stores']) assert.ok(m.errors[f], f);
});
