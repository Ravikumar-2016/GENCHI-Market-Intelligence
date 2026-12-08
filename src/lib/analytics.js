// Pure functions: ordinary programming logic only (no external services, no AI).

export const round = (n, d = 2) => (n === null || n === undefined ? null : Math.round(n * 10 ** d) / 10 ** d);

export function median(nums) {
  if (!nums.length) return null;
  const a = [...nums].sort((x, y) => x - y);
  const m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}
const avg = (nums) => (nums.length ? nums.reduce((s, x) => s + x, 0) / nums.length : null);
const keyOf = (s) => String(s).trim().toLowerCase();

/** Price per standard unit. g/kg -> per 100 g, ml/l -> per 100 ml, pcs -> per piece. */
export function unitPrice(price, size, unit) {
  if (!size || !unit || !(size > 0)) return null;
  switch (unit) {
    case 'g': return { value: (price / size) * 100, unit: 'per 100 g' };
    case 'kg': return { value: (price / (size * 1000)) * 100, unit: 'per 100 g' };
    case 'ml': return { value: (price / size) * 100, unit: 'per 100 ml' };
    case 'l': return { value: (price / (size * 1000)) * 100, unit: 'per 100 ml' };
    case 'pcs': return { value: price / size, unit: 'per piece' };
    default: return null;
  }
}

const isAvailable = (o) => o.stock === 'in_stock' || o.stock === 'low_stock';
export const availabilityPct = (obs) => (obs.length ? round((obs.filter(isAvailable).length / obs.length) * 100, 1) : null);

export function dominantCurrency(obs) {
  const c = {};
  for (const o of obs) c[o.currency] = (c[o.currency] || 0) + 1;
  return Object.entries(c).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? null;
}

function countBy(obs, field) {
  const m = new Map();
  for (const o of obs) m.set(o[field], (m.get(o[field]) || 0) + 1);
  return [...m.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/**
 * obs: observation rows. opts.currency: currency used for price figures (default: most frequent).
 * Counts and availability use all observations; price figures use only the selected currency.
 */
export function computeAnalytics(obs, opts = {}) {
  const currencies = [...new Set(obs.map((o) => o.currency))].sort();
  const currency = opts.currency && currencies.includes(opts.currency) ? opts.currency : dominantCurrency(obs);
  const priced = obs.filter((o) => o.currency === currency);
  const prices = priced.map((o) => o.price);

  let priceStats = null;
  if (priced.length) {
    const minO = priced.reduce((a, b) => (b.price < a.price ? b : a));
    const maxO = priced.reduce((a, b) => (b.price > a.price ? b : a));
    priceStats = {
      currency, count: priced.length,
      min: minO.price, max: maxO.price, avg: round(avg(prices)), median: round(median(prices)),
      minObservation: minO, maxObservation: maxO,
    };
  }

  // Product comparison (same product name + brand, same currency, across stores)
  const pm = new Map();
  for (const o of priced) {
    const k = `${keyOf(o.product_name)}|${keyOf(o.brand)}`;
    if (!pm.has(k)) pm.set(k, []);
    pm.get(k).push(o);
  }
  const products = [...pm.values()].map((list) => {
    const p = list.map((o) => o.price);
    const min = Math.min(...p), max = Math.max(...p);
    const cheapest = list.find((o) => o.price === min);
    const dearest = list.find((o) => o.price === max);
    const storeCount = new Set(list.map((o) => keyOf(o.store_name))).size;
    return {
      product_name: list[0].product_name, brand: list[0].brand, category: list[0].category, currency,
      observations: list.length, storeCount,
      min, max, avg: round(avg(p)),
      spreadPct: min > 0 ? round(((max - min) / min) * 100, 1) : null,
      cheapestStore: cheapest.store_name, mostExpensiveStore: dearest.store_name,
      stores: list.map((o) => ({ store: o.store_name, price: o.price, stock: o.stock, promotion: o.promotion })),
    };
  }).sort((a, b) => (b.spreadPct ?? -1) - (a.spreadPct ?? -1) || a.product_name.localeCompare(b.product_name));

  // Store price index: for products seen in >= 2 stores, store price / product average * 100
  const idxAcc = new Map();
  for (const list of pm.values()) {
    const stores = new Set(list.map((o) => keyOf(o.store_name)));
    if (stores.size < 2) continue;
    const mean = avg(list.map((o) => o.price));
    if (!mean) continue;
    for (const o of list) {
      const k = keyOf(o.store_name);
      if (!idxAcc.has(k)) idxAcc.set(k, { store: o.store_name, vals: [] });
      idxAcc.get(k).vals.push((o.price / mean) * 100);
    }
  }
  const storeIndex = [...idxAcc.values()].map((s) => ({ store: s.store, index: round(avg(s.vals), 1), comparableProducts: s.vals.length }))
    .sort((a, b) => a.index - b.index || a.store.localeCompare(b.store));

  // Brand comparison
  const bm = new Map();
  for (const o of obs) { const k = keyOf(o.brand); if (!bm.has(k)) bm.set(k, []); bm.get(k).push(o); }
  const brands = [...bm.values()].map((list) => {
    const pl = list.filter((o) => o.currency === currency);
    const ups = pl.map((o) => unitPrice(o.price, o.pack_size, o.pack_unit)).filter(Boolean);
    return {
      brand: list[0].brand, observations: list.length,
      distinctProducts: new Set(list.map((o) => keyOf(o.product_name))).size,
      storeCount: new Set(list.map((o) => keyOf(o.store_name))).size,
      avgPrice: pl.length ? round(avg(pl.map((o) => o.price))) : null, currency,
      availabilityPct: availabilityPct(list),
      promotions: list.filter((o) => o.promotion).length,
      unitPriceRows: ups.length,
    };
  }).sort((a, b) => b.observations - a.observations || a.brand.localeCompare(b.brand));

  // Store comparison
  const sm = new Map();
  for (const o of obs) { const k = keyOf(o.store_name); if (!sm.has(k)) sm.set(k, []); sm.get(k).push(o); }
  const idxMap = new Map(storeIndex.map((s) => [keyOf(s.store), s.index]));
  const stores = [...sm.entries()].map(([k, list]) => {
    const pl = list.filter((o) => o.currency === currency);
    return {
      store: list[0].store_name, location: list.find((o) => o.store_location)?.store_location ?? '',
      observations: list.length,
      avgPrice: pl.length ? round(avg(pl.map((o) => o.price))) : null, currency,
      priceIndex: idxMap.get(k) ?? null,
      availabilityPct: availabilityPct(list),
      outOfStock: list.filter((o) => o.stock === 'out_of_stock').length,
      promotions: list.filter((o) => o.promotion).length,
    };
  }).sort((a, b) => b.observations - a.observations || a.store.localeCompare(b.store));

  // Unit prices, grouped by unit
  const unitRows = [];
  for (const o of priced) {
    const u = unitPrice(o.price, o.pack_size, o.pack_unit);
    if (u) unitRows.push({ id: o.id, product_name: o.product_name, brand: o.brand, store: o.store_name, price: o.price, pack_size: o.pack_size, pack_unit: o.pack_unit, unitPrice: round(u.value, 2), unitLabel: u.unit });
  }
  unitRows.sort((a, b) => a.unitLabel.localeCompare(b.unitLabel) || a.unitPrice - b.unitPrice);

  const outOfStockList = obs.filter((o) => o.stock === 'out_of_stock').map((o) => ({ product_name: o.product_name, brand: o.brand, store: o.store_name }));

  return {
    totals: {
      observations: obs.length,
      stores: sm.size,
      brands: bm.size,
      distinctProducts: new Set(obs.map((o) => `${keyOf(o.product_name)}|${keyOf(o.brand)}`)).size,
      promotions: obs.filter((o) => o.promotion).length,
    },
    currencies, currency, priceStats, products, storeIndex, brands, stores, unitRows,
    availability: {
      availablePct: availabilityPct(obs),
      inStock: obs.filter((o) => o.stock === 'in_stock').length,
      lowStock: obs.filter((o) => o.stock === 'low_stock').length,
      outOfStock: outOfStockList.length,
      outOfStockList,
    },
    categoryDistribution: countBy(obs, 'category'),
  };
}

/** Coverage for a mission: which target stores have at least one observation. */
export function computeCoverage(targetStores, tasks, obs) {
  const seen = new Set(obs.map((o) => keyOf(o.store_name)));
  const visited = targetStores.filter((s) => seen.has(keyOf(s)));
  const notVisited = targetStores.filter((s) => !seen.has(keyOf(s)));
  const targetKeys = new Set(targetStores.map(keyOf));
  const extraStores = [...new Set(obs.map((o) => o.store_name))].filter((s) => !targetKeys.has(keyOf(s)));
  const completed = tasks.filter((t) => t.status === 'completed').length;
  return {
    targetCount: targetStores.length,
    visitedCount: visited.length,
    visitedPct: targetStores.length ? round((visited.length / targetStores.length) * 100, 1) : 0,
    notVisited, extraStores,
    tasksTotal: tasks.length, tasksCompleted: completed,
    progressPct: tasks.length ? round((completed / tasks.length) * 100, 1) : 0,
  };
}
