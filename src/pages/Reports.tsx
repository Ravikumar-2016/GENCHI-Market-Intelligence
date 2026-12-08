import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { downloadCsv, qs, useFetch } from '../api';
import { BarBlock } from '../components';
import type { Mission, Report } from '../types';
import { Download, FileText, Printer, ArrowLeft } from 'lucide-react';
import { Badge, Card, DemoTag, Empty, Loading, PageTitle, Table, btnPrimary, btnSecondary, btnSmall, fmtMoney, fmtPct, inputCls, td } from '../ui';

export function ReportsPage() {
  const { data, error, loading } = useFetch<Mission[]>('/api/missions');
  return (
    <div>
      <PageTitle title="Reports" icon={FileText} subtitle="Structured research reports generated from recorded observations using fixed rules and templates." />
      <Card flush>
        {!data ? <Loading error={loading ? null : error} /> : data.length === 0 ? <div className="p-5"><Empty icon={FileText}>No missions yet. Create a research mission and record observations to generate a report.</Empty></div> : (
          <Table caption="Research reports by mission" head={['Mission', 'Company', 'Status', 'Observations', 'Report', 'Export']}>
            {data.map((m) => (
              <tr key={m.id}>
                <td className={`${td} font-medium text-slate-900`}>{m.title}{m.is_demo ? <DemoTag /> : null}</td><td className={td}>{m.company}</td><td className={td}><Badge value={m.status} /></td><td className={`${td} tabular-nums`}>{m.observation_count}</td>
                <td className={td}><Link to={`/reports/${m.id}`} className={`${btnPrimary} ${btnSmall}`}><Printer size={14} aria-hidden="true" />View / print</Link></td>
                <td className={`${td} whitespace-nowrap`}>
                  <button className={`${btnSecondary} ${btnSmall}`} onClick={() => void downloadCsv(`/api/reports/${m.id}/observations.csv`)}><Download size={14} aria-hidden="true" />Observations CSV</button>{' '}
                  <button className={`${btnSecondary} ${btnSmall}`} onClick={() => void downloadCsv(`/api/reports/${m.id}/comparison.csv`)}><Download size={14} aria-hidden="true" />Comparison CSV</button>
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </div>
  );
}

export function ReportView() {
  const { id } = useParams();
  const [currency, setCurrency] = useState('');
  const { data: r, error, loading } = useFetch<Report>(`/api/reports/${id}${qs({ currency })}`);
  if (!r) return <Loading error={loading ? null : error} />;
  const m = r.mission; const a = r.analytics; const cur = a.currency ?? 'JPY';
  const photoByObs = new Map<number, number>();
  r.photos.forEach((p) => photoByObs.set(p.observation_id, (photoByObs.get(p.observation_id) ?? 0) + 1));
  const H = ({ n, t }: { n: number; t: string }) => <h2 className="mb-2 mt-7 border-b border-slate-300 pb-1 text-lg font-semibold text-slate-900 print:mt-5 print:text-base">{n}. {t}</h2>;
  const sub = 'mb-1 mt-4 text-sm font-semibold text-slate-800';

  return (
    <div className="mx-auto max-w-5xl">
      <div className="no-print mb-4 flex flex-wrap items-center gap-2">
        <Link to="/reports" className={btnSecondary}><ArrowLeft size={16} aria-hidden="true" />Back to reports</Link>
        <button className={btnPrimary} onClick={() => window.print()}><Printer size={16} aria-hidden="true" />Print / save as PDF</button>
        <button className={btnSecondary} onClick={() => void downloadCsv(`/api/reports/${m.id}/observations.csv`)}><Download size={16} aria-hidden="true" />Download observations CSV</button>
        <button className={btnSecondary} onClick={() => void downloadCsv(`/api/reports/${m.id}/comparison.csv`)}><Download size={16} aria-hidden="true" />Download comparison CSV</button>
        {a.currencies.length > 1 && (
          <select className={`${inputCls} w-auto`} aria-label="Report currency" value={currency || a.currency || ''} onChange={(e) => setCurrency(e.target.value)}>{a.currencies.map((c) => <option key={c}>{c}</option>)}</select>
        )}
      </div>
      <article className="report-doc rounded-xl border border-slate-200 bg-white p-5 text-slate-800 shadow-sm sm:p-8 print:rounded-none print:border-0 print:p-0 print:shadow-none">
        {m.is_demo ? <div className="print-break mb-4 rounded border border-fuchsia-300 bg-fuchsia-50 p-2 text-sm font-semibold text-fuchsia-900 print:bg-transparent">DEMONSTRATION REPORT: all data is fictional and is not real market research.</div> : null}

        <header className="print-break border-b-2 border-slate-800 pb-4">
          <p className="text-xs font-medium uppercase tracking-widest text-slate-500">GENCHI Market Intelligence - Retail research report</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900 print:text-2xl">{m.title}</h1>
          <dl className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2 lg:grid-cols-3">
            <div><dt className="inline text-slate-500">Prepared for: </dt><dd className="inline font-medium">{m.company}</dd></div>
            <div><dt className="inline text-slate-500">Location: </dt><dd className="inline font-medium">{m.city}, {m.country}</dd></div>
            <div><dt className="inline text-slate-500">Category: </dt><dd className="inline font-medium">{m.category}</dd></div>
            <div><dt className="inline text-slate-500">Deadline: </dt><dd className="inline font-medium">{m.deadline}</dd></div>
            <div><dt className="inline text-slate-500">Generated: </dt><dd className="inline font-medium">{new Date(r.generatedAt).toLocaleString()}</dd></div>
          </dl>
        </header>

        <section className="print-break mt-5 rounded-lg border border-slate-200 bg-slate-50 p-4 print:bg-transparent" aria-label="Executive summary">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-600">Executive summary</h3>
          <p className="mt-2 text-sm font-medium text-slate-900">{r.summary.headline}</p>
          {r.summary.highlights.length > 0 && (
            <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {r.summary.highlights.map((h, i) => (
                <div key={i} className="rounded border border-slate-200 bg-white p-2 print:bg-transparent">
                  <dt className="text-xs text-slate-500">{h.label}</dt>
                  <dd className="text-base font-semibold tabular-nums text-slate-900">{h.value}</dd>
                </div>
              ))}
            </dl>
          )}
        </section>

        <H n={1} t="Research objective" /><p className="whitespace-pre-wrap text-sm leading-relaxed">{m.objective}</p>

        <H n={2} t="Mission details" />
        <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
          <div><dt className="inline text-slate-500">Company: </dt><dd className="inline">{m.company}</dd></div>
          <div><dt className="inline text-slate-500">Market: </dt><dd className="inline">{m.city}, {m.country}</dd></div>
          <div><dt className="inline text-slate-500">Category: </dt><dd className="inline">{m.category}</dd></div>
          <div><dt className="inline text-slate-500">Deadline: </dt><dd className="inline">{m.deadline}</dd></div>
          <div><dt className="inline text-slate-500">Status: </dt><dd className="inline capitalize">{m.status}</dd></div>
          <div><dt className="inline text-slate-500">Task progress: </dt><dd className="inline">{r.coverage.tasksCompleted} of {r.coverage.tasksTotal} stores completed</dd></div>
          <div className="sm:col-span-2"><dt className="inline text-slate-500">Instructions: </dt><dd className="inline whitespace-pre-wrap">{m.instructions || '-'}</dd></div>
        </dl>

        <H n={3} t="Key findings (generated by predefined rules)" />
        <ul className="list-disc space-y-1 pl-5 text-sm">{r.findings.map((f, i) => <li key={i}>{f}</li>)}</ul>

        <H n={4} t="Stores surveyed" />
        <p className="mb-2 text-sm">Coverage: {r.coverage.visitedCount} of {r.coverage.targetCount} target stores ({fmtPct(r.coverage.visitedPct)}).{r.coverage.notVisited.length ? ` Not yet visited: ${r.coverage.notVisited.join(', ')}.` : ''}</p>
        <Table caption="Stores surveyed" head={['Store', 'Location', 'Observations', 'Avg price', 'Price index', 'Available', 'Out of stock', 'Promos']}>
          {r.storesSurveyed.map((s) => <tr key={s.store}><td className={td}>{s.store}</td><td className={td}>{s.location || '-'}</td><td className={td}>{s.observations}</td><td className={td}>{fmtMoney(s.avgPrice, cur)}</td><td className={td}>{s.priceIndex ?? 'n/a'}</td><td className={td}>{fmtPct(s.availabilityPct)}</td><td className={td}>{s.outOfStock}</td><td className={td}>{s.promotions}</td></tr>)}
        </Table>
        <p className="mt-1 text-xs text-slate-500">Price index: 100 = average of all stores; lower is cheaper.</p>

        <H n={5} t="Price comparisons" />
        {a.priceStats && <p className="mb-2 text-sm">{cur}: minimum {fmtMoney(a.priceStats.min, cur)}, maximum {fmtMoney(a.priceStats.max, cur)}, average {fmtMoney(a.priceStats.avg, cur)}, median {fmtMoney(a.priceStats.median, cur)} ({a.priceStats.count} observations).</p>}
        <p className="mb-1 text-xs text-slate-500">Average price by store ({cur}); shorter bars are cheaper stores.</p>
        <div className="print-break"><BarBlock layout="vertical" data={a.stores.filter((s) => s.avgPrice !== null) as unknown as Record<string, unknown>[]} x="store" y="avgPrice" height={Math.max(160, a.stores.length * 40)} /></div>
        <Table caption="Product price comparison" head={['Product', 'Brand', 'Stores', 'Min', 'Max', 'Average', 'Spread', 'Cheapest at']}>
          {a.products.map((p) => <tr key={`${p.product_name}|${p.brand}`}><td className={td}>{p.product_name}</td><td className={td}>{p.brand}</td><td className={td}>{p.storeCount}</td><td className={td}>{fmtMoney(p.min, cur)}</td><td className={td}>{fmtMoney(p.max, cur)}</td><td className={td}>{fmtMoney(p.avg, cur)}</td><td className={td}>{p.storeCount > 1 ? fmtPct(p.spreadPct) : 'n/a'}</td><td className={td}>{p.storeCount > 1 ? p.cheapestStore : '-'}</td></tr>)}
        </Table>
        {a.unitRows.length > 0 && (<div className="print-break">
          <h3 className={sub}>Price per unit (lowest first within each basis)</h3>
          <Table caption="Price per unit" head={['Product', 'Store', 'Pack', 'Unit price']}>
            {a.unitRows.slice(0, 12).map((u) => <tr key={u.id}><td className={td}>{u.product_name} ({u.brand})</td><td className={td}>{u.store}</td><td className={td}>{u.pack_size} {u.pack_unit}</td><td className={td}>{fmtMoney(u.unitPrice, cur)} {u.unitLabel}</td></tr>)}
          </Table>
        </div>)}

        <H n={6} t="Availability statistics" />
        <p className="mb-2 text-sm">{fmtPct(a.availability.availablePct)} of observations were in stock or low stock: {a.availability.inStock} in stock, {a.availability.lowStock} low stock, {a.availability.outOfStock} out of stock.</p>
        <Table caption="Availability by brand" head={['Brand', 'Observations', 'Available', 'Avg price', 'Promotions']}>
          {a.brands.map((b) => <tr key={b.brand}><td className={td}>{b.brand}</td><td className={td}>{b.observations}</td><td className={td}>{fmtPct(b.availabilityPct)}</td><td className={td}>{fmtMoney(b.avgPrice, cur)}</td><td className={td}>{b.promotions}</td></tr>)}
        </Table>

        <H n={7} t="Products observed" />
        <Table caption="Products observed" head={['Date', 'Store', 'Product', 'Brand', 'Price', 'Pack', 'Stock', 'Shelf', 'Promotion', 'Photos']}>
          {r.observations.map((o) => (
            <tr key={o.id}><td className={`${td} whitespace-nowrap`}>{o.observed_on}</td><td className={td}>{o.store_name}</td><td className={td}>{o.product_name}</td><td className={td}>{o.brand}</td><td className={`${td} whitespace-nowrap`}>{fmtMoney(o.price, o.currency)}</td><td className={td}>{o.pack_size ? `${o.pack_size} ${o.pack_unit}` : '-'}</td><td className={td}><Badge value={o.stock} /></td><td className={td}>{o.shelf_placement || '-'}</td><td className={td}>{o.promotion || '-'}</td><td className={td}>{photoByObs.get(o.id) ?? 0}</td></tr>
          ))}
        </Table>

        <H n={8} t="Supporting photographs" />
        {r.photos.length === 0 ? <p className="text-sm text-slate-500">No photographs were attached.</p> : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 print:grid-cols-3">
            {r.photos.map((p, i) => {
              const o = r.observations.find((x) => x.id === p.observation_id);
              return (
                <li key={p.id} className="print-break break-inside-avoid text-xs">
                  <figure>
                    <img src={p.url} alt={p.caption || 'Evidence photo'} className="h-32 w-full rounded border border-slate-200 object-cover print:h-28" />
                    <figcaption className="mt-1"><span className="font-medium">Photo {i + 1}.</span> {o ? `${o.product_name}, ${o.store_name}` : ''}{p.caption ? <span className="block text-slate-500">{p.caption}</span> : null}</figcaption>
                  </figure>
                </li>
              );
            })}
          </ul>
        )}

        <H n={9} t="Worker observations" />
        {r.workerObservations.comments.length === 0 && r.workerObservations.notes.length === 0 ? <p className="text-sm text-slate-500">No worker comments or notes were recorded.</p> : (
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {r.workerObservations.comments.map((c) => <li key={`c${c.id}`}><span className="font-medium">{c.author}:</span> {c.body}</li>)}
            {r.workerObservations.notes.map((n) => <li key={`n${n.observation_id}`}><span className="font-medium">{n.store}, {n.product}:</span> {n.notes}</li>)}
          </ul>
        )}

        <H n={10} t="Research limitations" />
        <ul className="list-disc space-y-1 pl-5 text-sm">{r.limitations.map((l, i) => <li key={i}>{l}</li>)}</ul>
      </article>
    </div>
  );
}
