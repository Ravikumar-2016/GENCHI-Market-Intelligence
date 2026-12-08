import { useState } from 'react';
import { api, qs, useFetch } from '../api';
import { Modal, ObservationForm } from '../components';
import type { Mission, Observation } from '../types';
import { Badge, Card, DemoTag, Empty, Loading, PageTitle, Table, btnDanger, btnPrimary, btnSecondary, btnSmall, fmtMoney, inputCls, td } from '../ui';

export default function ObservationsPage() {
  const [f, setF] = useState({ mission_id: '', q: '', store: '', brand: '', category: '', stock: '', from: '', to: '', has_photo: '' });
  const missions = useFetch<Mission[]>('/api/missions');
  const all = useFetch<Observation[]>(`/api/observations${qs({ mission_id: f.mission_id })}`);
  const list = useFetch<Observation[]>(`/api/observations${qs(f)}`);
  const [editing, setEditing] = useState<Observation | null>(null);
  const [adding, setAdding] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const set = (k: string) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));
  const opts = (key: 'store_name' | 'brand' | 'category') => [...new Set((all.data ?? []).map((o) => o[key]))].sort();
  const reloadAll = () => { list.reload(); all.reload(); missions.reload(); };

  async function remove(o: Observation) {
    if (!confirm(`Delete the observation "${o.product_name}" at ${o.store_name}? Its photos will also be deleted.`)) return;
    try { await api.del(`/api/observations/${o.id}`); setMsg('Observation deleted.'); reloadAll(); } catch (e) { setMsg((e as Error).message); }
  }

  return (
    <div>
      <PageTitle title="Store Observations" subtitle="Product information recorded by KUROKO in physical stores."
        actions={<button className={btnPrimary} onClick={() => setAdding(true)}>Add observation</button>} />
      <Card>
        <div className="mb-3 grid gap-2 md:grid-cols-4">
          <input className={`${inputCls} md:col-span-2`} placeholder="Search product, brand, store, notes, promotion" aria-label="Search observations" value={f.q} onChange={set('q')} />
          <select className={inputCls} aria-label="Mission" value={f.mission_id} onChange={set('mission_id')}><option value="">All missions</option>{missions.data?.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}</select>
          <select className={inputCls} aria-label="Store" value={f.store} onChange={set('store')}><option value="">All stores</option>{opts('store_name').map((s) => <option key={s}>{s}</option>)}</select>
          <select className={inputCls} aria-label="Brand" value={f.brand} onChange={set('brand')}><option value="">All brands</option>{opts('brand').map((s) => <option key={s}>{s}</option>)}</select>
          <select className={inputCls} aria-label="Category" value={f.category} onChange={set('category')}><option value="">All categories</option>{opts('category').map((s) => <option key={s}>{s}</option>)}</select>
          <select className={inputCls} aria-label="Stock" value={f.stock} onChange={set('stock')}><option value="">Any stock level</option><option value="in_stock">In stock</option><option value="low_stock">Low stock</option><option value="out_of_stock">Out of stock</option></select>
          <select className={inputCls} aria-label="Photos" value={f.has_photo} onChange={set('has_photo')}><option value="">With or without photos</option><option value="1">With photos</option><option value="0">Without photos</option></select>
          <div className="flex items-center gap-1"><input type="date" className={inputCls} aria-label="From date" value={f.from} onChange={set('from')} /><span>-</span><input type="date" className={inputCls} aria-label="To date" value={f.to} onChange={set('to')} /></div>
        </div>
        <div className="mb-2 flex items-center justify-between text-sm text-slate-600">
          <span>{list.data ? `${list.data.length} observations` : ''}</span>
          <button className={`${btnSecondary} ${btnSmall}`} onClick={() => setF({ mission_id: '', q: '', store: '', brand: '', category: '', stock: '', from: '', to: '', has_photo: '' })}>Clear filters</button>
        </div>
        {msg && <div role="status" className="mb-2 rounded bg-slate-100 p-2 text-sm">{msg}</div>}
        {!list.data ? <Loading error={list.loading ? null : list.error} /> : list.data.length === 0 ? <Empty>No observations match the filters.</Empty> : (
          <Table head={['Date', 'Mission', 'Store', 'Product', 'Brand', 'Category', 'Price', 'Pack', 'Stock', 'Promotion', 'Photos', 'Actions']}>
            {list.data.map((o) => (
              <tr key={o.id}>
                <td className={`${td} whitespace-nowrap`}>{o.observed_on}</td>
                <td className={td}>{o.mission_title.replace('DEMO: ', '')}{o.is_demo ? <DemoTag /> : null}</td>
                <td className={td}>{o.store_name}</td><td className={td}>{o.product_name}</td><td className={td}>{o.brand}</td><td className={td}>{o.category}</td>
                <td className={`${td} whitespace-nowrap`}>{fmtMoney(o.price, o.currency)}</td>
                <td className={`${td} whitespace-nowrap`}>{o.pack_size ? `${o.pack_size} ${o.pack_unit}` : '-'}</td>
                <td className={td}><Badge value={o.stock} /></td><td className={td}>{o.promotion || '-'}</td><td className={td}>{o.photo_count}</td>
                <td className={`${td} whitespace-nowrap`}>
                  <button className={`${btnSecondary} ${btnSmall}`} onClick={() => setEditing(o)}>Edit</button>{' '}
                  <button className={`${btnDanger} ${btnSmall}`} onClick={() => remove(o)}>Delete</button>
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      {editing && (
        <Modal title="Edit observation" onClose={() => setEditing(null)}>
          <ObservationForm key={editing.id} missions={missions.data ?? []} initial={editing} onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); setMsg('Observation saved.'); reloadAll(); }} />
        </Modal>
      )}
      {adding && (
        <Modal title="Add observation" onClose={() => setAdding(false)}>
          <ObservationForm missions={(missions.data ?? []).filter((m) => m.status === 'active' || m.status === 'draft')} onCancel={() => setAdding(false)}
            onSaved={() => { setAdding(false); setMsg('Observation added.'); reloadAll(); }} />
        </Modal>
      )}
    </div>
  );
}
