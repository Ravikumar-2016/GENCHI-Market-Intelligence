import { useState } from 'react';
import { qs, useFetch } from '../api';
import { BarBlock, PieBlock } from '../components';
import type { Analytics, Mission } from '../types';
import { BarChart3, Boxes, Store, Tag, TrendingDown, TrendingUp, Scale, CheckCircle2, Percent, MapPin, SearchX } from 'lucide-react';
import { Badge, Card, Empty, Field, Loading, PageTitle, Stat, Table, fmtMoney, fmtPct, inputCls, td } from '../ui';

const Explain = ({ children }: { children: string }) => <p className="mb-3 text-xs text-slate-500">{children}</p>;

export function ComparisonTables({ a }: { a: Analytics }) {
  const cur = a.currency ?? 'JPY';
  const [pq, setPq] = useState('');
  const products = a.products.filter((p) => `${p.product_name} ${p.brand}`.toLowerCase().includes(pq.toLowerCase()));
  const [unit, setUnit] = useState('');
  const unitLabels = [...new Set(a.unitRows.map((u) => u.unitLabel))];
  const units = a.unitRows.filter((u) => !unit || u.unitLabel === unit);
  return (
    <div className="space-y-4">
      <Card title={`Product price comparison across stores (${cur})`} subtitle="Spread % is the gap between the highest and lowest store price for the same product.">
        <input className={`${inputCls} mb-3 max-w-sm`} placeholder="Search product or brand" aria-label="Search products" value={pq} onChange={(e) => setPq(e.target.value)} />
        {products.length === 0 ? <Empty icon={SearchX}>{pq ? 'No products match your search.' : 'No product has been recorded yet. Record observations of the same product in several stores to compare prices.'}</Empty> : (
          <Table caption="Product price comparison" head={['Product', 'Brand', 'Stores', 'Min', 'Max', 'Average', 'Spread', 'Cheapest at', 'Most expensive at']}>
            {products.map((p) => (
              <tr key={`${p.product_name}|${p.brand}`}>
                <td className={td}>{p.product_name}</td><td className={td}>{p.brand}</td><td className={td}>{p.storeCount}</td>
                <td className={td}>{fmtMoney(p.min, cur)}</td><td className={td}>{fmtMoney(p.max, cur)}</td><td className={td}>{fmtMoney(p.avg, cur)}</td>
                <td className={td}>{p.storeCount > 1 ? fmtPct(p.spreadPct) : 'n/a'}</td>
                <td className={td}>{p.storeCount > 1 ? p.cheapestStore : '-'}</td><td className={td}>{p.storeCount > 1 ? p.mostExpensiveStore : '-'}</td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      <div className="grid gap-4 xl:grid-cols-2">
        <Card title="Brand comparison" subtitle="How each brand performs across all recorded stores." flush>
          {a.brands.length === 0 ? <Empty>No data yet.</Empty> : (
            <Table caption="Brand comparison" head={['Brand', 'Obs.', 'Products', 'Stores', `Avg price`, 'Available', 'Promos']}>
              {a.brands.map((b) => <tr key={b.brand}><td className={td}>{b.brand}</td><td className={td}>{b.observations}</td><td className={td}>{b.distinctProducts}</td><td className={td}>{b.storeCount}</td><td className={td}>{fmtMoney(b.avgPrice, cur)}</td><td className={td}>{fmtPct(b.availabilityPct)}</td><td className={td}>{b.promotions}</td></tr>)}
            </Table>
          )}
        </Card>
        <Card title="Store comparison" subtitle="Price index: 100 = average of all stores, lower = cheaper." flush>
          {a.stores.length === 0 ? <Empty>No data yet.</Empty> : (
            <Table caption="Store comparison" head={['Store', 'Obs.', 'Avg price', 'Price index', 'Available', 'Out of stock', 'Promos']}>
              {a.stores.map((s) => <tr key={s.store}><td className={td}>{s.store}</td><td className={td}>{s.observations}</td><td className={td}>{fmtMoney(s.avgPrice, cur)}</td><td className={td}>{s.priceIndex ?? 'n/a'}</td><td className={td}>{fmtPct(s.availabilityPct)}</td><td className={td}>{s.outOfStock}</td><td className={td}>{s.promotions}</td></tr>)}
            </Table>
          )}
          <p className="border-t border-slate-100 px-5 py-3 text-xs text-slate-500">Price index: the store's price relative to the average of all stores for products seen in at least two stores (100 = average, lower is cheaper).</p>
        </Card>
      </div>
      <Card title="Price per standard unit" subtitle="Price divided by pack size, so different pack sizes can be compared fairly.">
        <div className="mb-3 flex flex-wrap items-end gap-3">
          <div className="w-full max-w-xs"><Field label="Unit basis"><select className={`${inputCls} max-w-xs`} value={unit} onChange={(e) => setUnit(e.target.value)}><option value="">All unit bases</option>{unitLabels.map((u) => <option key={u}>{u}</option>)}</select></Field></div>
          <span className="text-xs text-slate-500">Only compare rows with the same basis. Lowest first.</span>
        </div>
        {units.length === 0 ? <Empty icon={Scale}>No observations have a packaging size yet. Enter the pack size and unit when recording an observation to see price per unit.</Empty> : (
          <Table caption="Price per standard unit" head={['Product', 'Brand', 'Store', 'Price', 'Pack', 'Unit price']}>
            {units.slice(0, 30).map((u) => <tr key={u.id}><td className={td}>{u.product_name}</td><td className={td}>{u.brand}</td><td className={td}>{u.store}</td><td className={td}>{fmtMoney(u.price, cur)}</td><td className={td}>{u.pack_size} {u.pack_unit}</td><td className={td}>{fmtMoney(u.unitPrice, cur)} {u.unitLabel}</td></tr>)}
          </Table>
        )}
      </Card>
    </div>
  );
}

export default function Comparison() {
  const missions = useFetch<Mission[]>('/api/missions');
  const [f, setF] = useState({ mission_id: '', category: '', currency: '' });
  const { data: a, error, loading } = useFetch<Analytics>(`/api/analytics${qs(f)}`);
  const set = (k: string) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));
  const cur = a?.currency ?? 'JPY';
  const rows = (x: unknown) => x as Record<string, unknown>[];
  return (
    <div>
      <PageTitle title="Market Comparison" icon={BarChart3} subtitle="Prices, availability and coverage calculated from recorded observations." />
      <Card className="mb-4" title="Filters" subtitle="Narrow the comparison. All figures below update automatically.">
        <div className="grid gap-3 md:grid-cols-3">
          <Field label="Mission">
            <select className={inputCls} value={f.mission_id} onChange={(e) => setF({ mission_id: e.target.value, category: '', currency: '' })}>
              <option value="">All missions</option>{missions.data?.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}
            </select>
          </Field>
          <Field label="Category">
            <select className={inputCls} value={f.category} onChange={set('category')}>
              <option value="">All categories</option>{a?.filterOptions?.categories.map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
          <Field label="Currency">
            <select className={inputCls} value={f.currency} onChange={set('currency')}>
              <option value="">Currency (auto)</option>{a?.currencies.map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
        </div>
        {a && a.currencies.length > 1 && <p className="mt-3 text-xs text-amber-700">Several currencies are present. Price figures use {a.currency} only; no conversion is applied.</p>}
      </Card>
      {!a ? <Loading error={loading ? null : error} /> : a.totals.observations === 0 ? (
        <Empty icon={SearchX}>No observations for this selection. Try choosing All missions or another category, or record store observations first. Comparisons need the same product in at least two stores.</Empty>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-4">
            <Stat icon={TrendingDown} tone="green" label="Minimum price" value={fmtMoney(a.priceStats?.min, cur)} hint={a.priceStats ? `${a.priceStats.minObservation.product_name}, ${a.priceStats.minObservation.store_name}` : ''} />
            <Stat icon={TrendingUp} tone="rose" label="Maximum price" value={fmtMoney(a.priceStats?.max, cur)} hint={a.priceStats ? `${a.priceStats.maxObservation.product_name}, ${a.priceStats.maxObservation.store_name}` : ''} />
            <Stat icon={Tag} label="Average / median" value={fmtMoney(a.priceStats?.avg, cur)} hint={`Median ${fmtMoney(a.priceStats?.median, cur)}`} />
            <Stat icon={CheckCircle2} tone="green" label="Availability" value={fmtPct(a.availability.availablePct)} hint={`${a.availability.inStock} in, ${a.availability.lowStock} low, ${a.availability.outOfStock} out`} />
            <Stat icon={Boxes} tone="cyan" label="Observations" value={a.totals.observations} hint={`${a.totals.distinctProducts} products, ${a.totals.brands} brands`} />
            <Stat icon={Store} tone="cyan" label="Stores" value={a.totals.stores} />
            <Stat icon={Percent} tone="amber" label="Promotions seen" value={a.totals.promotions} />
            <Stat icon={MapPin} tone="slate" label="Research coverage" value={a.coverage ? fmtPct(a.coverage.visitedPct) : 'n/a'} hint={a.coverage ? `${a.coverage.visitedCount} of ${a.coverage.targetCount} target stores; ${a.coverage.progressPct}% tasks done` : 'Select one mission'} />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card title={`Average price by brand (${cur})`}>
              <Explain>Each bar is a brand; taller means a higher average shelf price.</Explain>
              <BarBlock data={rows(a.brands.filter((b) => b.avgPrice !== null))} x="brand" y="avgPrice" color="#4f46e5" />
            </Card>
            <Card title={`Store price comparison (${cur})`}>
              <Explain>Each bar is a store's average recorded price; shorter bars are cheaper stores.</Explain>
              <BarBlock layout="vertical" height={Math.max(200, a.stores.length * 46)} data={rows(a.stores.filter((s) => s.avgPrice !== null))} x="store" y="avgPrice" color="#0891b2" />
            </Card>
            <Card title="Availability by store (%)">
              <Explain>Share of observations in stock or low stock at each store; longer bars mean better availability.</Explain>
              <BarBlock layout="vertical" height={Math.max(200, a.stores.length * 46)} data={rows(a.stores)} x="store" y="availabilityPct" color="#16a34a" suffix="%" />
            </Card>
            <Card title="Product category distribution">
              <Explain>Share of recorded observations per product category.</Explain>
              <PieBlock data={a.categoryDistribution} />
            </Card>
          </div>
          {a.availability.outOfStock > 0 && (
            <Card title="Out-of-stock observations" subtitle="Products that shelves were missing when the worker visited.">
              <ul className="flex flex-wrap gap-2 text-sm">{a.availability.outOfStockList.map((o, i) => <li key={i} className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-2 py-1"><Badge value="out_of_stock" /> {o.product_name} ({o.store})</li>)}</ul>
            </Card>
          )}
          <ComparisonTables a={a} />
        </div>
      )}
    </div>
  );
}
