import { useEffect, useState, type FormEvent } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api, ApiError } from './api';
import type { Mission, Observation, Photo } from './types';
import { CHART_COLORS, ErrorBanner, Field, btnDanger, btnPrimary, btnSecondary, btnSmall, inputCls } from './ui';

export const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export function BarBlock({ data, x, y, height = 240, color = CHART_COLORS[0], suffix = '', layout = 'horizontal' }: {
  data: Record<string, unknown>[]; x: string; y: string; height?: number; color?: string; suffix?: string; layout?: 'horizontal' | 'vertical';
}) {
  if (!data.length) return <div className="p-6 text-center text-sm text-slate-500">No data for this chart yet.</div>;
  return (
    <ResponsiveContainer width="100%" height={height}>
      {layout === 'horizontal' ? (
        <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey={x} tick={{ fontSize: 11 }} interval={0} angle={data.length > 4 ? -20 : 0} textAnchor={data.length > 4 ? 'end' : 'middle'} height={data.length > 4 ? 60 : 30} />
          <YAxis tick={{ fontSize: 11 }} allowDecimals />
          <Tooltip formatter={(v) => `${v}${suffix}`} />
          <Bar dataKey={y} fill={color} radius={[3, 3, 0, 0]} isAnimationActive={false} />
        </BarChart>
      ) : (
        <BarChart data={data} layout="vertical" margin={{ top: 8, right: 16, left: 8, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" horizontal={false} />
          <XAxis type="number" tick={{ fontSize: 11 }} />
          <YAxis type="category" dataKey={x} width={150} tick={{ fontSize: 11 }} />
          <Tooltip formatter={(v) => `${v}${suffix}`} />
          <Bar dataKey={y} fill={color} radius={[0, 3, 3, 0]} isAnimationActive={false} />
        </BarChart>
      )}
    </ResponsiveContainer>
  );
}

export function PieBlock({ data, height = 240 }: { data: { name: string; count: number }[]; height?: number }) {
  if (!data.length) return <div className="p-6 text-center text-sm text-slate-500">No data for this chart yet.</div>;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <PieChart>
        <Pie data={data} dataKey="count" nameKey="name" outerRadius="75%" label={(e: { name?: string; value?: number }) => `${e.name ?? ''} (${e.value ?? 0})`} isAnimationActive={false}>
          {data.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
        </Pie>
        <Tooltip />
        <Legend />
      </PieChart>
    </ResponsiveContainer>
  );
}

const blank = (missionId?: number) => ({
  mission_id: missionId ? String(missionId) : '', store_name: '', store_location: '', product_name: '', brand: '', category: '',
  price: '', currency: 'JPY', pack_size: '', pack_unit: '', stock: 'in_stock', shelf_placement: '', promotion: '',
  observed_on: todayStr(), notes: '', worker_name: '',
});

export function ObservationForm({ missions, initial, fixedMission, storeOptions = [], defaultCategory, onSaved, onCancel }: {
  missions: Mission[]; initial?: Observation | null; fixedMission?: number; storeOptions?: string[];
  defaultCategory?: string; onSaved: (o: Observation) => void; onCancel?: () => void;
}) {
  const editing = Boolean(initial);
  const [f, setF] = useState<Record<string, string>>(() => {
    if (initial) {
      return {
        ...blank(initial.mission_id), store_name: initial.store_name, store_location: initial.store_location, product_name: initial.product_name,
        brand: initial.brand, category: initial.category, price: String(initial.price), currency: initial.currency,
        pack_size: initial.pack_size === null ? '' : String(initial.pack_size), pack_unit: initial.pack_unit ?? '', stock: initial.stock,
        shelf_placement: initial.shelf_placement, promotion: initial.promotion, observed_on: initial.observed_on, notes: initial.notes, worker_name: initial.worker_name,
      };
    }
    return { ...blank(fixedMission), category: defaultCategory ?? '' };
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [caption, setCaption] = useState('');
  const [existing, setExisting] = useState<{ id: number; url: string; caption: string }[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (initial) api.get<{ photos: { id: number; url: string; caption: string }[] }>(`/api/observations/${initial.id}`)
      .then((d) => setExisting(d.photos.map((p) => ({ id: p.id, url: p.url, caption: p.caption })))).catch(() => undefined);
  }, [initial]);

  const set = (k: string) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setErrors({}); setMessage(null);
    try {
      const body = { ...f, mission_id: Number(f.mission_id) || undefined, price: f.price, pack_size: f.pack_size || null, pack_unit: f.pack_unit || null };
      const saved = editing ? await api.put<Observation>(`/api/observations/${initial!.id}`, body) : await api.post<Observation>('/api/observations', body);
      if (files.length) {
        const fd = new FormData();
        files.forEach((file) => fd.append('photos', file));
        fd.append('caption', caption);
        try { await api.upload(`/api/observations/${saved.id}/photos`, fd); }
        catch (err) {
          setMessage(`Observation saved, but the photo upload failed: ${(err as Error).message}`);
          setBusy(false); onSaved(saved); return;
        }
      }
      if (!editing) { setF({ ...blank(fixedMission || Number(f.mission_id)), category: f.category, store_name: f.store_name, store_location: f.store_location, worker_name: f.worker_name, observed_on: f.observed_on }); setFiles([]); setCaption(''); }
      onSaved(saved);
    } catch (err) {
      if (err instanceof ApiError) { setErrors(err.errors || {}); setMessage(err.errors ? 'Please correct the highlighted fields.' : err.message); }
      else setMessage('Network error. Please try again.');
    } finally { setBusy(false); }
  }

  async function removePhoto(id: number) {
    if (!confirm('Delete this photo?')) return;
    await api.del(`/api/photos/${id}`);
    setExisting((x) => x.filter((p) => p.id !== id));
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-3">
      <ErrorBanner message={message} />
      <div className="grid gap-3 md:grid-cols-2">
        {!fixedMission && (
          <Field label="Mission *" error={errors.mission_id}>
            <select className={inputCls} value={f.mission_id} onChange={set('mission_id')} disabled={editing}>
              <option value="">Select a mission</option>
              {missions.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}
            </select>
          </Field>
        )}
        <Field label="Store name *" error={errors.store_name}>
          <input className={inputCls} list="store-options" value={f.store_name} onChange={set('store_name')} maxLength={100} />
          <datalist id="store-options">{storeOptions.map((s) => <option key={s} value={s} />)}</datalist>
        </Field>
        <Field label="Store location" error={errors.store_location}><input className={inputCls} value={f.store_location} onChange={set('store_location')} placeholder="District, city" /></Field>
        <Field label="Product name *" error={errors.product_name}><input className={inputCls} value={f.product_name} onChange={set('product_name')} maxLength={120} /></Field>
        <Field label="Brand *" error={errors.brand}><input className={inputCls} value={f.brand} onChange={set('brand')} maxLength={60} /></Field>
        <Field label="Product category *" error={errors.category}><input className={inputCls} value={f.category} onChange={set('category')} maxLength={60} /></Field>
        <Field label="Price *" error={errors.price}><input className={inputCls} inputMode="decimal" value={f.price} onChange={set('price')} placeholder="e.g. 150" /></Field>
        <Field label="Currency" error={errors.currency}>
          <select className={inputCls} value={f.currency} onChange={set('currency')}>{['JPY', 'USD', 'EUR', 'GBP', 'INR'].map((c) => <option key={c}>{c}</option>)}</select>
        </Field>
        <Field label="Packaging size" error={errors.pack_size} hint="Needed to calculate price per unit"><input className={inputCls} inputMode="decimal" value={f.pack_size} onChange={set('pack_size')} placeholder="e.g. 500" /></Field>
        <Field label="Unit" error={errors.pack_unit}>
          <select className={inputCls} value={f.pack_unit} onChange={set('pack_unit')}><option value="">-</option>{['g', 'kg', 'ml', 'l', 'pcs'].map((u) => <option key={u}>{u}</option>)}</select>
        </Field>
        <Field label="Stock availability" error={errors.stock}>
          <select className={inputCls} value={f.stock} onChange={set('stock')}>
            <option value="in_stock">In stock</option><option value="low_stock">Low stock</option><option value="out_of_stock">Out of stock</option>
          </select>
        </Field>
        <Field label="Shelf placement" error={errors.shelf_placement}><input className={inputCls} value={f.shelf_placement} onChange={set('shelf_placement')} placeholder="e.g. Eye level, end-cap" /></Field>
        <Field label="Promotional offer" error={errors.promotion}><input className={inputCls} value={f.promotion} onChange={set('promotion')} placeholder="e.g. 2 for 250 JPY" /></Field>
        <Field label="Observation date *" error={errors.observed_on}><input type="date" className={inputCls} value={f.observed_on} onChange={set('observed_on')} /></Field>
        <Field label="Worker name" error={errors.worker_name}><input className={inputCls} value={f.worker_name} onChange={set('worker_name')} placeholder="KUROKO name" /></Field>
      </div>
      <Field label="Additional notes" error={errors.notes}><textarea className={inputCls} rows={2} value={f.notes} onChange={set('notes')} maxLength={1000} /></Field>

      <fieldset className="rounded-md border border-slate-200 p-3">
        <legend className="px-1 text-sm font-medium text-slate-700">Supporting photographs</legend>
        {existing.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-2">
            {existing.map((p) => (
              <div key={p.id} className="w-24 text-center">
                <img src={p.url} alt={p.caption || 'Evidence'} className="h-16 w-24 rounded border object-cover" />
                <button type="button" className={`${btnDanger} ${btnSmall} mt-1`} onClick={() => removePhoto(p.id)}>Delete</button>
              </div>
            ))}
          </div>
        )}
        <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple aria-label="Choose photographs" onChange={(e) => setFiles(Array.from(e.target.files || []))} className="block w-full text-sm" />
        <p className="mt-1 text-xs text-slate-500">JPEG, PNG, WebP or GIF, up to 5 files of 5 MB each.</p>
        {files.length > 0 && <input className={`${inputCls} mt-2`} placeholder="Caption for these photos (optional)" value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={200} />}
      </fieldset>

      <div className="flex gap-2">
        <button type="submit" className={btnPrimary} disabled={busy}>{busy ? 'Saving...' : editing ? 'Save changes' : 'Save observation'}</button>
        {onCancel && <button type="button" className={btnSecondary} onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);
  return (
    <div className="no-print fixed inset-0 z-40 flex items-start justify-center overflow-y-auto bg-slate-900/50 p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="mt-8 w-full max-w-3xl rounded-lg bg-white p-5 shadow-xl">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button className={`${btnSecondary} ${btnSmall}`} onClick={onClose} aria-label="Close">Close</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export type { Photo };
