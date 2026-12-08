import { computeAnalytics, computeCoverage, unitPrice, round } from './analytics.js';
import { parseStores } from './validate.js';

const money = (n, cur) => `${cur} ${Number.isInteger(n) ? n.toLocaleString('en-US') : n.toFixed(2)}`;

/**
 * Builds a structured report using predefined rules and templates.
 * No AI and no external services: every sentence comes from a template filled with computed numbers.
 */
export function buildReport({ mission, tasks, observations, photos, comments }, opts = {}) {
  const targetStores = parseStores(mission.target_stores);
  const analytics = computeAnalytics(observations, { currency: opts.currency });
  const coverage = computeCoverage(targetStores, tasks, observations);
  const cur = analytics.currency;
  const t = analytics.totals;
  const findings = [];

  if (t.observations === 0) {
    findings.push('No observations have been recorded for this mission yet, so no findings can be generated.');
  } else {
    findings.push(`Coverage: ${coverage.visitedCount} of ${coverage.targetCount} target stores have at least one observation (${coverage.visitedPct}%). ${coverage.tasksCompleted} of ${coverage.tasksTotal} store tasks are marked completed.`);
    if (coverage.notVisited.length) findings.push(`Target stores without observations: ${coverage.notVisited.join(', ')}.`);
    findings.push(`Dataset: ${t.observations} observations covering ${t.distinctProducts} distinct products from ${t.brands} brands in ${t.stores} stores.`);

    const ps = analytics.priceStats;
    if (ps) {
      findings.push(`Prices (${cur}, ${ps.count} observations): minimum ${money(ps.min, cur)} (${ps.minObservation.product_name}, ${ps.minObservation.store_name}), maximum ${money(ps.max, cur)} (${ps.maxObservation.product_name}, ${ps.maxObservation.store_name}), average ${money(ps.avg, cur)}, median ${money(ps.median, cur)}.`);
    }
    if (analytics.currencies.length > 1) {
      findings.push(`Several currencies were recorded (${analytics.currencies.join(', ')}). Price figures use ${cur} only; no currency conversion is applied.`);
    }

    const multi = analytics.products.filter((p) => p.storeCount >= 2 && p.spreadPct !== null);
    if (multi.length) {
      const top = multi[0];
      findings.push(`Largest price difference: ${top.product_name} (${top.brand}) ranges from ${money(top.min, cur)} at ${top.cheapestStore} to ${money(top.max, cur)} at ${top.mostExpensiveStore}, a spread of ${top.spreadPct}% across ${top.storeCount} stores.`);
      findings.push(`${multi.length} of ${analytics.products.length} products were observed in two or more stores and can be compared directly.`);
    } else {
      findings.push('No product was observed in two or more stores, so no direct price comparison between stores is possible yet.');
    }

    if (analytics.storeIndex.length >= 2) {
      const lo = analytics.storeIndex[0], hi = analytics.storeIndex[analytics.storeIndex.length - 1];
      findings.push(`Price index on comparable products (100 = average of the stores compared): lowest ${lo.store} at ${lo.index} (${lo.comparableProducts} comparable products), highest ${hi.store} at ${hi.index} (${hi.comparableProducts} comparable products).`);
    }

    const av = analytics.availability;
    findings.push(`Availability: ${av.availablePct}% of observations were in stock or low stock (${av.inStock} in stock, ${av.lowStock} low stock, ${av.outOfStock} out of stock).`);
    if (av.outOfStock) {
      const names = av.outOfStockList.slice(0, 5).map((o) => `${o.product_name} at ${o.store}`).join('; ');
      findings.push(`Out of stock: ${names}${av.outOfStockList.length > 5 ? `; and ${av.outOfStockList.length - 5} more` : ''}.`);
    }

    if (t.promotions) {
      const pct = round((t.promotions / t.observations) * 100, 1);
      const ex = observations.filter((o) => o.promotion).slice(0, 3).map((o) => `${o.product_name} at ${o.store_name} (${o.promotion})`).join('; ');
      findings.push(`Promotions: ${t.promotions} observations (${pct}%) carried a promotional offer. Examples: ${ex}.`);
    } else {
      findings.push('Promotions: no promotional offers were recorded.');
    }

    for (const label of ['per 100 g', 'per 100 ml', 'per piece']) {
      const rows = analytics.unitRows.filter((r) => r.unitLabel === label);
      if (rows.length >= 2) {
        findings.push(`Lowest price ${label}: ${rows[0].product_name} (${rows[0].brand}) at ${rows[0].store}, ${money(rows[0].unitPrice, cur)} ${label}; highest: ${rows[rows.length - 1].product_name} at ${rows[rows.length - 1].store}, ${money(rows[rows.length - 1].unitPrice, cur)} ${label}.`);
      }
    }

    if (analytics.brands.length) {
      const b = analytics.brands[0];
      findings.push(`Most observed brand: ${b.brand} (${b.observations} observations, ${b.storeCount} stores${b.avgPrice !== null ? `, average price ${money(b.avgPrice, cur)}` : ''}).`);
    }
    const top = analytics.categoryDistribution[0];
    if (top) findings.push(`Most observed category: ${top.name} (${top.count} of ${t.observations} observations).`);
  }

  // Executive summary: headline sentence and key figures, all computed from the recorded data.
  const ps0 = analytics.priceStats;
  const summary = t.observations === 0
    ? { headline: 'No observations have been recorded for this mission yet, so there is nothing to summarise.', highlights: [] }
    : {
      headline: `This report summarises ${t.observations} observations of ${t.distinctProducts} products from ${t.stores} of ${coverage.targetCount} target stores for the mission "${mission.title}" (${mission.company}, ${mission.city}, ${mission.country}). `
        + `${ps0 ? `Recorded prices range from ${money(ps0.min, cur)} to ${money(ps0.max, cur)} (${cur}). ` : ''}`
        + `${analytics.availability.availablePct}% of observations were available on the shelf.`,
      highlights: [
        { label: 'Observations', value: String(t.observations) },
        { label: 'Stores covered', value: `${coverage.visitedCount} / ${coverage.targetCount}` },
        { label: 'Distinct products', value: String(t.distinctProducts) },
        { label: 'Price range', value: ps0 ? `${money(ps0.min, cur)} - ${money(ps0.max, cur)}` : '-' },
        { label: 'Average price', value: ps0 ? money(ps0.avg, cur) : '-' },
        { label: 'Availability', value: `${analytics.availability.availablePct}%` },
        { label: 'Promotions seen', value: String(t.promotions) },
        { label: 'Photos', value: String(photos.length) },
      ],
    };

  const photoCount = photos.length;
  const obsWithPhoto = new Set(photos.map((p) => p.observation_id)).size;
  const noSize = observations.filter((o) => !o.pack_size).length;
  const limitations = [
    `Based on ${t.observations} manually entered observations from ${t.stores} stores; values were recorded by the assigned worker and have not been independently verified.`,
    'Each price is a single observation on the recorded date. Prices, promotions and stock levels can change daily and differ between branches of the same chain.',
    'The sample is small and not randomly selected, so averages and indexes describe the observed stores only and are not statistically representative of the market.',
    'Price figures are calculated within one currency; no exchange-rate conversion is applied.',
    `${observations.length - obsWithPhoto} of ${observations.length} observations have no supporting photograph.`,
    `${noSize} observations have no packaging size, so a price per unit could not be calculated for them.`,
    'Key findings are produced by fixed rules and templates from the recorded data. They are not interpretations of causes or recommendations.',
  ];
  if (mission.is_demo) limitations.unshift('DEMONSTRATION DATA: this mission and its observations are fictional and were created only to demonstrate the application. They are not real market research.');

  const rows = observations.map((o) => {
    const u = unitPrice(o.price, o.pack_size, o.pack_unit);
    return { ...o, unit_price: u ? round(u.value, 2) : null, unit_label: u ? u.unit : null, photo_count: photos.filter((p) => p.observation_id === o.id).length };
  });

  return {
    generatedAt: new Date().toISOString(),
    mission, coverage, tasks,
    storesSurveyed: analytics.stores,
    observations: rows, analytics, findings, summary,
    workerObservations: {
      comments,
      notes: observations.filter((o) => o.notes).map((o) => ({ observation_id: o.id, store: o.store_name, product: o.product_name, notes: o.notes, worker: o.worker_name, observed_on: o.observed_on })),
    },
    photos: photos.map((p) => ({ id: p.id, observation_id: p.observation_id, url: p.url, caption: p.caption, original_name: p.original_name })),
    photoCount,
    limitations,
  };
}
