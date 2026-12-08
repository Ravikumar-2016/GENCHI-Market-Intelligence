import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Eye, PackageSearch, Plus, SearchX } from 'lucide-react';
import { api, qs, useFetch } from '../api';
import { Modal, ObservationForm } from '../components';
import type { Mission, Observation, Photo } from '../types';
import { Badge, Card, DemoTag, Empty, Field, Loading, PageTitle, Table, btnDanger, btnPrimary, btnSecondary, btnSmall, confirmDialog, fmtMoney, inputCls, td, toast } from '../ui';

const EMPTY = { mission_id: '', q: '', store: '', brand: '', category: '', stock: '', from: '', to: '', has_photo: '' };
const PAGE = 100;

export default function ObservationsPage() {
  const [f, setF] = useState(EMPTY);
  const missions = useFetch<Mission[]>('/api/missions');
  const all = useFetch<Observation[]>(`/api/observations${qs({ mission_id: f.mission_id })}`);
  const list = useFetch<Observation[]>(`/api/observations${qs(f)}`);
  const photoList = useFetch<Photo[]>(`/api/photos${qs({ mission_id: f.mission_id })}`);
  const [editing, setEditing] = useState<Observation | null>(null);
  const [adding, setAdding] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ photos: Photo[]; index: number } | null>(null);
  const [limit, setLimit] = useState(PAGE);
  const set = (k: string) => (e: { target: { value: string } }) => { setF((s) => ({ ...s, [k]: e.target.value })); setLimit(PAGE); };
  const opts = (key: 'store_name' | 'brand' | 'category') => [...new Set((all.data ?? []).map((o) => o[key]))].sort();
  const reloadAll = () => { list.reload(); all.reload(); missions.reload(); photoList.reload(); };
  const filtersActive = Object.values(f).some(Boolean);

  const photosByObs = useMemo(() => {
    const map = new Map<number, Photo[]>();
    for (const p of photoList.data ?? []) { const a = map.get(p.observation_id); if (a) a.push(p); else map.set(p.observation_id, [p]); }
    for (const a of map.values()) a.sort((x, y) => x.id - y.id);
    return map;
  }, [photoList.data]);

  async function remove(o: Observation) {
    const ok = await confirmDialog({ title: 'Delete observation', message: `Delete the observation "${o.product_name}" at ${o.store_name}? Its photos will also be deleted.`, confirmLabel: 'Delete observation' });
    if (!ok) return;
    try { await api.del(`/api/observations/${o.id}`); setMsg('Observation deleted.'); toast.success('Observation removed.'); reloadAll(); }
    catch (e) { setMsg((e as Error).message); toast.error('Could not delete the observation.'); }
  }

  const Thumbs = ({ o }: { o: Observation }) => {
    const ps = photosByObs.get(o.id) ?? [];
    if (!ps.length) return <span className="text-xs text-slate-400">{o.photo_count > 0 ? `${o.photo_count}` : 'None'}</span>;
    return (
      <div className="flex items-center gap-1">
        {ps.slice(0, 2).map((p, i) => (
          <button key={p.id} type="button" className="shrink-0 overflow-hidden rounded-md border border-slate-200 hover:ring-2 hover:ring-indigo-300" onClick={() => setPreview({ photos: ps, index: i })}>
            <img src={p.url} alt={`Photo of ${o.product_name} at ${o.store_name}`} loading="lazy" className="h-10 w-10 object-cover" />
          </button>
        ))}
        {ps.length > 2 && <button type="button" className="text-xs font-medium text-indigo-700 hover:underline" onClick={() => setPreview({ photos: ps, index: 2 })}>+{ps.length - 2}</button>}
      </div>
    );
  };

  const rows = list.data ?? [];
  const shown = rows.slice(0, limit);
  const pack = (o: Observation) => (o.pack_size ? `${o.pack_size} ${o.pack_unit ?? ''}`.trim() : '-');
  const Actions = ({ o }: { o: Observation }) => (
    <div className="flex gap-2">
      <button className={`${btnSecondary} ${btnSmall}`} onClick={() => setEditing(o)}>Edit</button>
      <button className={`${btnDanger} ${btnSmall}`} onClick={() => remove(o)}>Delete</button>
    </div>
  );

  return (
    <div>
      <PageTitle icon={PackageSearch} title="Store Observations" subtitle="Product information recorded by KUROKO in physical stores."
        actions={<button className={btnPrimary} onClick={() => setAdding(true)}><Plus size={16} aria-hidden="true" />Add observation</button>} />
      <Card>
        <div className="mb-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2"><Field label="Search observations"><input className={inputCls} placeholder="Product, brand, store, notes, promotion" value={f.q} onChange={set('q')} /></Field></div>
          <Field label="Mission"><select className={inputCls} value={f.mission_id} onChange={set('mission_id')}><option value="">All missions</option>{missions.data?.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}</select></Field>
          <Field label="Store"><select className={inputCls} value={f.store} onChange={set('store')}><option value="">All stores</option>{opts('store_name').map((s) => <option key={s}>{s}</option>)}</select></Field>
          <Field label="Brand"><select className={inputCls} value={f.brand} onChange={set('brand')}><option value="">All brands</option>{opts('brand').map((s) => <option key={s}>{s}</option>)}</select></Field>
          <Field label="Category"><select className={inputCls} value={f.category} onChange={set('category')}><option value="">All categories</option>{opts('category').map((s) => <option key={s}>{s}</option>)}</select></Field>
          <Field label="Stock"><select className={inputCls} value={f.stock} onChange={set('stock')}><option value="">Any stock level</option><option value="in_stock">In stock</option><option value="low_stock">Low stock</option><option value="out_of_stock">Out of stock</option></select></Field>
          <Field label="Photos"><select className={inputCls} value={f.has_photo} onChange={set('has_photo')}><option value="">With or without photos</option><option value="1">With photos</option><option value="0">Without photos</option></select></Field>
          <Field label="From date"><input type="date" className={inputCls} value={f.from} onChange={set('from')} /></Field>
          <Field label="To date"><input type="date" className={inputCls} value={f.to} onChange={set('to')} /></Field>
        </div>
        <div className="mb-3 flex items-center justify-between gap-2 text-sm text-slate-600">
          <span aria-live="polite">{list.data ? `${list.data.length} observations` : ''}</span>
          <button className={`${btnSecondary} ${btnSmall}`} onClick={() => { setF(EMPTY); setLimit(PAGE); }}>Clear filters</button>
        </div>
        {msg && <div role="status" className="mb-3 rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-sm text-slate-700">{msg}</div>}
        {!list.data ? <Loading error={list.loading ? null : list.error} /> : rows.length === 0 ? (
          filtersActive
            ? <Empty icon={SearchX} action={<button className={btnSecondary} onClick={() => { setF(EMPTY); setLimit(PAGE); }}>Clear filters</button>}>No results for these filters. Try fewer or broader filters.</Empty>
            : <Empty icon={PackageSearch} action={<button className={btnPrimary} onClick={() => setAdding(true)}>Add observation</button>}>No observations yet. Record one here or from the KUROKO Workspace.</Empty>
        ) : (
          <>
            <div className="hidden md:block">
              <Table caption="Store observations" head={['Product', 'Store', 'Price', 'Pack', 'Availability', 'Promotion / shelf', 'Photos', 'Date / worker', 'Actions']}>
                {shown.map((o) => (
                  <tr key={o.id}>
                    <td className={td}><div className="font-medium text-slate-900">{o.product_name}{o.is_demo ? <DemoTag /> : null}</div><div className="text-xs text-slate-500">{o.brand}{o.category ? ` - ${o.category}` : ''}</div></td>
                    <td className={td}><div>{o.store_name}</div><div className="text-xs text-slate-500">{o.store_location || '-'}</div></td>
                    <td className={`${td} whitespace-nowrap tabular-nums`}>{fmtMoney(o.price, o.currency)}</td>
                    <td className={`${td} whitespace-nowrap`}>{pack(o)}</td>
                    <td className={td}><Badge value={o.stock} /></td>
                    <td className={td}><div>{o.promotion || '-'}</div><div className="text-xs text-slate-500">{o.shelf_placement || '-'}</div></td>
                    <td className={td}><Thumbs o={o} /></td>
                    <td className={`${td} whitespace-nowrap`}><div>{o.observed_on}</div><div className="text-xs text-slate-500">{o.worker_name || '-'}</div></td>
                    <td className={td}><Actions o={o} /></td>
                  </tr>
                ))}
              </Table>
            </div>
            <ul className="space-y-3 md:hidden">
              {shown.map((o) => (
                <li key={o.id} className="rounded-xl border border-slate-200 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-medium text-slate-900">{o.product_name}{o.is_demo ? <DemoTag /> : null}</div>
                      <div className="text-xs text-slate-500">{o.brand}{o.category ? ` - ${o.category}` : ''}</div>
                    </div>
                    <div className="shrink-0 text-right font-semibold tabular-nums text-slate-900">{fmtMoney(o.price, o.currency)}</div>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-slate-600"><Badge value={o.stock} /><span>Pack: {pack(o)}</span></div>
                  <dl className="mt-2 space-y-0.5 text-sm text-slate-600">
                    <div><dt className="inline font-medium text-slate-700">Store: </dt><dd className="inline">{o.store_name}{o.store_location ? `, ${o.store_location}` : ''}</dd></div>
                    <div><dt className="inline font-medium text-slate-700">Promotion: </dt><dd className="inline">{o.promotion || '-'}</dd></div>
                    <div><dt className="inline font-medium text-slate-700">Shelf: </dt><dd className="inline">{o.shelf_placement || '-'}</dd></div>
                    <div><dt className="inline font-medium text-slate-700">Recorded: </dt><dd className="inline">{o.observed_on} by {o.worker_name || '-'}</dd></div>
                  </dl>
                  <div className="mt-3 flex items-center justify-between gap-2"><Thumbs o={o} /><Actions o={o} /></div>
                </li>
              ))}
            </ul>
            {rows.length > shown.length && (
              <div className="mt-3 text-center"><button className={btnSecondary} onClick={() => setLimit((l) => l + PAGE)}>Show more ({rows.length - shown.length} remaining)</button></div>
            )}
          </>
        )}
      </Card>
      {editing && (
        <Modal title="Edit observation" onClose={() => setEditing(null)}>
          <ObservationForm key={editing.id} missions={missions.data ?? []} initial={editing} brandOptions={opts('brand')} categoryOptions={opts('category')} storeOptions={opts('store_name')}
            onCancel={() => setEditing(null)} onSaved={(_o, info) => { setEditing(null); setMsg(info?.photoError ?? 'Observation saved.'); reloadAll(); }} />
        </Modal>
      )}
      {adding && (
        <Modal title="Add observation" onClose={() => setAdding(false)}>
          <ObservationForm missions={(missions.data ?? []).filter((m) => m.status === 'active' || m.status === 'draft')} brandOptions={opts('brand')} categoryOptions={opts('category')} storeOptions={opts('store_name')}
            onCancel={() => setAdding(false)} onSaved={(_o, info) => { setAdding(false); setMsg(info?.photoError ?? 'Observation added.'); reloadAll(); }} />
        </Modal>
      )}
      {preview && (() => {
        const p = preview.photos[preview.index];
        const n = preview.photos.length;
        const go = (d: number) => setPreview({ photos: preview.photos, index: (preview.index + d + n) % n });
        return (
          <Modal title="Photo preview" wide={false} onClose={() => setPreview(null)}>
            <img src={p.url} alt={`${p.product_name} at ${p.store_name}${p.caption ? `: ${p.caption}` : ''}`} className="max-h-[70vh] w-full rounded-lg bg-slate-100 object-contain" />
            <p className="mt-2 text-sm text-slate-700"><Eye size={14} className="mr-1 inline" aria-hidden="true" />{p.product_name} ({p.brand}) at {p.store_name}, {p.observed_on}{p.caption ? ` - ${p.caption}` : ''}</p>
            {n > 1 && (
              <div className="mt-3 flex items-center justify-between">
                <button className={btnSecondary} onClick={() => go(-1)}><ChevronLeft size={16} aria-hidden="true" />Previous</button>
                <span className="text-xs text-slate-500">{preview.index + 1} of {n}</span>
                <button className={btnSecondary} onClick={() => go(1)}>Next<ChevronRight size={16} aria-hidden="true" /></button>
              </div>
            )}
          </Modal>
        );
      })()}
    </div>
  );
}
