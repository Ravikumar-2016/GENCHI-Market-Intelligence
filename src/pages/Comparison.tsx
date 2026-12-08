import { useState } from 'react';
import { qs, useFetch } from '../api';
import { BarBlock, PieBlock } from '../components';
import type { Analytics, Mission } from '../types';
import { Badge, Card, Empty, Loading, PageTitle, Stat, Table, fmtMoney, fmtPct, inputCls, td } from '../ui';

export function ComparisonTables({ a }: { a: Analytics }) {
  const cur = a.currency ?? 'JPY';
  const [pq, setPq] = useState('');
  const products = a.products.filter((p) => `${p.product_name} ${p.brand}`.toLowerCase().includes(pq.toLowerCase()));
  const [unit, setUnit] = useState('');
  const unitLabels = [...new Set(a.unitRows.map((u) => u.unitLabel))];
  const units = a.unitRows.filter((u) => !unit || u.unitLabel === unit);
  return (
    <div className="space-y-4">
      <Card title={`Product price comparison across stores (${cur})`}>
        <input className={`${inputCls} mb-3 max-w-sm`} placeholder="Search product or brand" aria-label="Search products" value={pq} onChange={(e) => setPq(e.target.value)} />
        {products.length === 0 ? <Empty>No products to compare.</Empty> : (
          <Table head={['Product', 'Brand', 'Stores', 'Min', 'Max', 'Average', 'Spread', 'Cheapest at', 'Most expensive at']}>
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
      <div className="grid gap-4 2xl:grid-cols-2">
        <Card title="Brand comparison">
          {a.brands.length === 0 ? <Empty>No data.</Empty> : (
            <Table head={['Brand', 'Obs.', 'Products', 'Stores', `Avg price`, 'Available', 'Promos']}>
              {a.brands.map((b) => <tr key={b.brand}><td className={td}>{b.brand}</td><td className={td}>{b.observations}</td><td className={td}>{b.distinctProducts}</td><td className={td}>{b.storeCount}</td><td className={td}>{fmtMoney(b.avgPrice, cur)}</td><td className={td}>{fmtPct(b.availabilityPct)}</td><td className={td}>{b.promotions}</td></tr>)}
            </Table>
          )}
        </Card>
        <Card title="Store comparison">
          {a.stores.length === 0 ? <Empty>No data.</Empty> : (
            <Table head={['Store', 'Obs.', 'Avg price', 'Price index', 'Available', 'Out of stock', 'Promos']}>
              {a.stores.map((s) => <tr key={s.store}><td className={td}>{s.store}</td><td className={td}>{s.observations}</td><td className={td}>{fmtMoney(s.avgPrice, cur)}</td><td className={td}>{s.priceIndex ?? 'n/a'}</td><td className={td}>{fmtPct(s.availabilityPct)}</td><td className={td}>{s.outOfStock}</td><td className={td}>{s.promotions}</td></tr>)}
            </Table>
          )}
          <p className="mt-2 text-xs text-slate-500">Price index: the store's price relative to the average of all stores for products seen in at least two stores (100 = average, lower is cheaper).</p>
        </Card>
      </div>
      <Card title="Price per unit">
        <div className="mb-2 flex items-center gap-2">
          <select className={`${inputCls} max-w-xs`} aria-label="Unit basis" value={unit} onChange={(e) => setUnit(e.target.value)}><option value="">All unit bases</option>{unitLabels.map((u) => <option key={u}>{u}</option>)}</select>
          <span className="text-xs text-slate-500">Only compare rows with the same basis. Lowest first.</span>
        </div>
        {units.length === 0 ? <Empty>No observations have a packaging size yet.</Empty> : (
          <Table head={['Product', 'Brand', 'Store', 'Price', 'Pack', 'Unit price']}>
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
  return (
    <div>
      <PageTitle title="Market Comparison" subtitle="Prices, availability and coverage calculated from recorded observations." />
      <Card className="mb-4">
        <div className="grid gap-2 md:grid-cols-3">
          <select className={inputCls} aria-label="Mission" value={f.mission_id} onChange={(e) => setF({ mission_id: e.target.value, category: '', currency: '' })}>
            <option value="">All missions</option>{missions.data?.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}
          </select>
          <select className={inputCls} aria-label="Category" value={f.category} onChange={set('category')}>
            <option value="">All categories</option>{a?.filterOptions?.categories.map((c) => <option key={c}>{c}</option>)}
          </select>
          <select className={inputCls} aria-label="Currency" value={f.currency} onChange={set('currency')}>
            <option value="">Currency (auto)</option>{a?.currencies.map((c) => <option key={c}>{c}</option>)}
          </select>
        </div>
        {a && a.currencies.length > 1 && <p className="mt-2 text-xs text-amber-700">Several currencies are present. Price figures use {a.currency} only; no conversion is applied.</p>}
      </Card>
      {!a ? <Loading error={loading ? null : error} /> : a.totals.observations === 0 ? <Empty>No observations for this selection.</Empty> : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="Minimum price" value={fmtMoney(a.priceStats?.min, a.currency ?? 'JPY')} hint={a.priceStats ? `${a.priceStats.minObservation.product_name}, ${a.priceStats.minObservation.store_name}` : ''} />
            <Stat label="Maximum price" value={fmtMoney(a.priceStats?.max, a.currency ?? 'JPY')} hint={a.priceStats ? `${a.priceStats.maxObservation.product_name}, ${a.priceStats.maxObservation.store_name}` : ''} />
            <Stat label="Average / median" value={`${fmtMoney(a.priceStats?.avg, a.currency ?? 'JPY')}`} hint={`Median ${fmtMoney(a.priceStats?.median, a.currency ?? 'JPY')}`} />
            <Stat label="Availability" value={fmtPct(a.availability.availablePct)} hint={`${a.availability.inStock} in, ${a.availability.lowStock} low, ${a.availability.outOfStock} out`} />
            <Stat label="Observations" value={a.totals.observations} hint={`${a.totals.distinctProducts} products, ${a.totals.brands} brands`} />
            <Stat label="Stores" value={a.totals.stores} />
            <Stat label="Promotions seen" value={a.totals.promotions} />
            <Stat label="Research coverage" value={a.coverage ? fmtPct(a.coverage.visitedPct) : 'n/a'} hint={a.coverage ? `${a.coverage.visitedCount} of ${a.coverage.targetCount} target stores; ${a.coverage.progressPct}% tasks done` : 'Select one mission'} />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card title={`Average price by brand (${a.currency})`}><BarBlock data={a.brands.filter((b) => b.avgPrice !== null) as unknown as Record<string, unknown>[]} x="brand" y="avgPrice" color="#4f46e5" /></Card>
            <Card title={`Average price by store (${a.currency})`}><BarBlock layout="vertical" height={Math.max(200, a.stores.length * 46)} data={a.stores.filter((s) => s.avgPrice !== null) as unknown as Record<string, unknown>[]} x="store" y="avgPrice" color="#0891b2" /></Card>
            <Card title="Availability by store (%)"><BarBlock layout="vertical" height={Math.max(200, a.stores.length * 46)} data={a.stores as unknown as Record<string, unknown>[]} x="store" y="availabilityPct" color="#16a34a" suffix="%" /></Card>
            <Card title="Product category distribution"><PieBlock data={a.categoryDistribution} /></Card>
          </div>
          {a.availability.outOfStock > 0 && (
            <Card title="Out-of-stock observations">
              <ul className="flex flex-wrap gap-2 text-sm">{a.availability.outOfStockList.map((o, i) => <li key={i}><Badge value="out_of_stock" /> {o.product_name} ({o.store})</li>)}</ul>
            </Card>
          )}
          <ComparisonTables a={a} />
        </div>
      )}
    </div>
  );
}
