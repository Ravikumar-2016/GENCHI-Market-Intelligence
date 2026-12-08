import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { AlertTriangle, ImagePlus, X } from 'lucide-react';
import { api, ApiError } from './api';
import type { Mission, Observation, Photo } from './types';
import { ErrorBanner, Field, btnDanger, btnPrimary, btnSecondary, btnSmall, confirmDialog, inputCls, toast, useUnsavedWarning } from './ui';

export const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export { BarBlock, PieBlock } from './charts';

const MAX_FILES = 5;
const MAX_BYTES = 5 * 1024 * 1024;
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const fmtSize = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

const blank = (missionId?: number) => ({
  mission_id: missionId ? String(missionId) : '', store_name: '', store_location: '', product_name: '', brand: '', category: '',
  price: '', currency: 'JPY', pack_size: '', pack_unit: '', stock: 'in_stock', shelf_placement: '', promotion: '',
  observed_on: todayStr(), notes: '', worker_name: '',
});

type Preview = { key: string; file: File; url: string };
export type SaveInfo = { photoError?: string };

function Group({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="rounded-lg border border-slate-200 p-4">
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      {hint && <p className="mt-0.5 text-xs text-slate-500">{hint}</p>}
      <div className="mt-3 grid gap-3 sm:grid-cols-2">{children}</div>
    </section>
  );
}

export function ObservationForm({ missions, initial, fixedMission, storeOptions = [], brandOptions = [], categoryOptions = [], defaultCategory, prefillStore, onSaved, onCancel }: {
  missions: Mission[]; initial?: Observation | null; fixedMission?: number; storeOptions?: string[]; brandOptions?: string[]; categoryOptions?: string[];
  defaultCategory?: string; prefillStore?: { name: string; nonce: number } | null; onSaved: (o: Observation, info?: SaveInfo) => void; onCancel?: () => void;
}) {
  const editing = Boolean(initial);
  const uid = useId();
  const initialState = () => {
    if (initial) {
      return {
        ...blank(initial.mission_id), store_name: initial.store_name, store_location: initial.store_location, product_name: initial.product_name,
        brand: initial.brand, category: initial.category, price: String(initial.price), currency: initial.currency,
        pack_size: initial.pack_size === null ? '' : String(initial.pack_size), pack_unit: initial.pack_unit ?? '', stock: initial.stock,
        shelf_placement: initial.shelf_placement, promotion: initial.promotion, observed_on: initial.observed_on, notes: initial.notes, worker_name: initial.worker_name,
      } as Record<string, string>;
    }
    return { ...blank(fixedMission), category: defaultCategory ?? '' } as Record<string, string>;
  };
  const [f, setF] = useState<Record<string, string>>(initialState);
  const baseline = useRef(JSON.stringify(f));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [previews, setPreviews] = useState<Preview[]>([]);
  const previewsRef = useRef<Preview[]>([]);
  const [photoErrors, setPhotoErrors] = useState<string[]>([]);
  const [caption, setCaption] = useState('');
  const [existing, setExisting] = useState<{ id: number; url: string; caption: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [dup, setDup] = useState<string | null>(null);
  const lastBody = useRef<Record<string, unknown> | null>(null);

  previewsRef.current = previews;
  useEffect(() => () => { previewsRef.current.forEach((p) => URL.revokeObjectURL(p.url)); }, []);

  useEffect(() => {
    if (initial) api.get<{ photos: { id: number; url: string; caption: string }[] }>(`/api/observations/${initial.id}`)
      .then((d) => setExisting(d.photos.map((p) => ({ id: p.id, url: p.url, caption: p.caption })))).catch(() => undefined);
  }, [initial]);

  useEffect(() => {
    if (prefillStore) setF((s) => ({ ...s, store_name: prefillStore.name }));
  }, [prefillStore]);

  const dirty = editing
    ? JSON.stringify(f) !== baseline.current || previews.length > 0
    : ['product_name', 'brand', 'price', 'pack_size', 'shelf_placement', 'promotion', 'notes'].some((k) => f[k]) || previews.length > 0;
  useUnsavedWarning(dirty && !busy);

  const set = (k: string) => (e: { target: { value: string } }) => { setF((s) => ({ ...s, [k]: e.target.value })); setDup(null); };

  function addFiles(list: FileList | null) {
    if (!list) return;
    const problems: string[] = [];
    const next = [...previews];
    for (const file of Array.from(list)) {
      if (next.some((p) => p.file.name === file.name && p.file.size === file.size && p.file.lastModified === file.lastModified)) continue;
      if (!IMAGE_TYPES.includes(file.type)) { problems.push(`"${file.name}" is not a JPEG, PNG, WebP or GIF image.`); continue; }
      if (file.size > MAX_BYTES) { problems.push(`"${file.name}" is ${fmtSize(file.size)}; each photo must be 5 MB or smaller.`); continue; }
      if (next.length >= MAX_FILES) { problems.push(`"${file.name}" was not added: at most ${MAX_FILES} photos can be uploaded at a time.`); continue; }
      next.push({ key: `${file.name}-${file.size}-${file.lastModified}`, file, url: URL.createObjectURL(file) });
    }
    setPhotoErrors(problems);
    setPreviews(next);
  }
  function removeFile(key: string) {
    setPreviews((ps) => { const gone = ps.find((p) => p.key === key); if (gone) URL.revokeObjectURL(gone.url); return ps.filter((p) => p.key !== key); });
    setPhotoErrors([]);
  }
  function clearFiles() {
    previewsRef.current.forEach((p) => URL.revokeObjectURL(p.url));
    setPreviews([]); setCaption(''); setPhotoErrors([]);
  }

  async function submit(e?: FormEvent, allowDuplicate = false) {
    e?.preventDefault();
    setBusy(true); setErrors({}); setMessage(null); setStatus(null); setDup(null);
    try {
      let body: Record<string, unknown>;
      if (allowDuplicate && lastBody.current) body = { ...lastBody.current, allow_duplicate: true };
      else body = { ...f, mission_id: Number(f.mission_id) || undefined, price: f.price, pack_size: f.pack_size || null, pack_unit: f.pack_unit || null };
      lastBody.current = { ...body }; delete lastBody.current.allow_duplicate;
      const saved = editing ? await api.put<Observation>(`/api/observations/${initial!.id}`, body) : await api.post<Observation>('/api/observations', body);
      let info: SaveInfo | undefined;
      if (previews.length) {
        const fd = new FormData();
        previews.forEach((p) => fd.append('photos', p.file));
        fd.append('caption', caption);
        try { await api.upload(`/api/observations/${saved.id}/photos`, fd); }
        catch (err) {
          const text = `Observation saved, but the photo upload failed: ${(err as Error).message}`;
          setMessage(text); toast.error('Saved, but the photos were not uploaded.');
          setBusy(false); onSaved(saved, { photoError: text }); return;
        }
      }
      if (!editing) {
        const next = { ...blank(fixedMission || Number(f.mission_id)), category: f.category, store_name: f.store_name, store_location: f.store_location, worker_name: f.worker_name, observed_on: f.observed_on };
        setF(next); baseline.current = JSON.stringify(next); clearFiles();
        setStatus(`Saved: ${saved.product_name} at ${saved.store_name}.`);
        toast.success(`Observation recorded for ${saved.store_name}.`);
      } else {
        setStatus('Observation saved.');
        toast.success('Changes saved.');
        if (previews.length) { clearFiles(); api.get<{ photos: { id: number; url: string; caption: string }[] }>(`/api/observations/${saved.id}`).then((d) => setExisting(d.photos)).catch(() => undefined); }
      }
      onSaved(saved, info);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409 && err.errors?.duplicate) setDup(err.message);
      else if (err instanceof ApiError) { setErrors(err.errors || {}); setMessage(err.errors ? 'Please correct the highlighted fields.' : err.message); }
      else setMessage(`The observation was not saved (${err instanceof Error ? err.message : 'unknown error'}). Your entries are still in the form.`);
    } finally { setBusy(false); }
  }

  async function removePhoto(id: number) {
    const ok = await confirmDialog({ title: 'Delete photo', message: 'Delete this photo? This cannot be undone.', confirmLabel: 'Delete photo' });
    if (!ok) return;
    try { await api.del(`/api/photos/${id}`); setExisting((x) => x.filter((p) => p.id !== id)); toast.success('Photo deleted.'); }
    catch (err) { toast.error((err as Error).message); }
  }

  const storeList = `${uid}-stores`, brandList = `${uid}-brands`, catList = `${uid}-cats`;
  const uniq = (a: string[]) => [...new Set(a.filter(Boolean))];

  return (
    <form onSubmit={(e) => submit(e)} noValidate className="space-y-4">
      <ErrorBanner message={message} />
      {status && <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{status}</div>}
      <p className="text-xs text-slate-500">Fields marked <span className="text-red-500">*</span> are required.</p>

      <Group title="Product">
        {!fixedMission && (
          <Field label="Mission" required error={errors.mission_id}>
            <select className={inputCls} value={f.mission_id} onChange={set('mission_id')} disabled={editing}>
              <option value="">Select a mission</option>
              {missions.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}
            </select>
          </Field>
        )}
        <Field label="Store name" required error={errors.store_name}>
          <input className={inputCls} list={storeList} value={f.store_name} onChange={set('store_name')} maxLength={100} />
          <datalist id={storeList}>{uniq(storeOptions).map((s) => <option key={s} value={s} />)}</datalist>
        </Field>
        <Field label="Store location" error={errors.store_location}><input className={inputCls} value={f.store_location} onChange={set('store_location')} placeholder="District, city" /></Field>
        <Field label="Product name" required error={errors.product_name}><input className={inputCls} value={f.product_name} onChange={set('product_name')} maxLength={120} /></Field>
        <Field label="Brand" required error={errors.brand}>
          <input className={inputCls} list={brandList} value={f.brand} onChange={set('brand')} maxLength={60} />
          <datalist id={brandList}>{uniq(brandOptions).map((s) => <option key={s} value={s} />)}</datalist>
        </Field>
        <Field label="Product category" required error={errors.category}>
          <input className={inputCls} list={catList} value={f.category} onChange={set('category')} maxLength={60} />
          <datalist id={catList}>{uniq([...categoryOptions, defaultCategory ?? '']).map((s) => <option key={s} value={s} />)}</datalist>
        </Field>
      </Group>

      <Group title="Price & pack">
        <Field label="Price" required error={errors.price}><input className={inputCls} inputMode="decimal" value={f.price} onChange={set('price')} placeholder="e.g. 150" /></Field>
        <Field label="Currency" error={errors.currency}>
          <select className={inputCls} value={f.currency} onChange={set('currency')}>{['JPY', 'USD', 'EUR', 'GBP', 'INR'].map((c) => <option key={c}>{c}</option>)}</select>
        </Field>
        <Field label="Packaging size" error={errors.pack_size} hint="Needed to calculate price per unit"><input className={inputCls} inputMode="decimal" value={f.pack_size} onChange={set('pack_size')} placeholder="e.g. 500" /></Field>
        <Field label="Unit" error={errors.pack_unit}>
          <select className={inputCls} value={f.pack_unit} onChange={set('pack_unit')}><option value="">-</option>{['g', 'kg', 'ml', 'l', 'pcs'].map((u) => <option key={u}>{u}</option>)}</select>
        </Field>
      </Group>

      <Group title="Availability & shelf">
        <Field label="Stock availability" error={errors.stock}>
          <select className={inputCls} value={f.stock} onChange={set('stock')}>
            <option value="in_stock">In stock</option><option value="low_stock">Low stock</option><option value="out_of_stock">Out of stock</option>
          </select>
        </Field>
        <Field label="Observation date" required error={errors.observed_on}><input type="date" className={inputCls} value={f.observed_on} onChange={set('observed_on')} /></Field>
        <Field label="Shelf placement" error={errors.shelf_placement}><input className={inputCls} value={f.shelf_placement} onChange={set('shelf_placement')} placeholder="e.g. Eye level, end-cap" /></Field>
        <Field label="Promotional offer" error={errors.promotion}><input className={inputCls} value={f.promotion} onChange={set('promotion')} placeholder="e.g. 2 for 250 JPY" /></Field>
      </Group>

      <section className="rounded-lg border border-slate-200 p-4">
        <h3 className="text-sm font-semibold text-slate-900">Notes & evidence</h3>
        <div className="mt-3 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Worker name" error={errors.worker_name}><input className={inputCls} value={f.worker_name} onChange={set('worker_name')} placeholder="KUROKO name" /></Field>
          </div>
          <Field label="Additional notes" error={errors.notes}><textarea className={inputCls} rows={2} value={f.notes} onChange={set('notes')} maxLength={1000} /></Field>

          <div>
            <div className="mb-1 text-sm font-medium text-slate-700">Supporting photographs</div>
            {existing.length > 0 && (
              <ul className="mb-3 flex flex-wrap gap-3">
                {existing.map((p) => (
                  <li key={p.id} className="w-28">
                    <img src={p.url} alt={p.caption || 'Saved evidence photo'} className="h-20 w-28 rounded-lg border border-slate-200 object-cover" />
                    <button type="button" className={`${btnDanger} ${btnSmall} mt-1 w-full`} onClick={() => removePhoto(p.id)}>Delete</button>
                  </li>
                ))}
              </ul>
            )}
            <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple aria-label="Choose photographs"
              onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }}
              className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-2 file:text-sm file:font-medium file:text-indigo-700 hover:file:bg-indigo-100" />
            <p className="mt-1 text-xs text-slate-500">JPEG, PNG, WebP or GIF, up to {MAX_FILES} files of 5 MB each per upload.</p>
            {photoErrors.length > 0 && (
              <ul role="alert" className="mt-2 space-y-1 rounded-lg border border-red-200 bg-red-50 p-2 text-xs text-red-700">
                {photoErrors.map((m) => <li key={m} className="flex items-start gap-1.5"><AlertTriangle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />{m}</li>)}
              </ul>
            )}
            {previews.length > 0 && (
              <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
                {previews.map((p) => (
                  <li key={p.key} className="relative rounded-lg border border-slate-200 bg-white p-1.5">
                    <img src={p.url} alt={`Preview of ${p.file.name}`} className="h-20 w-full rounded object-cover" />
                    <div className="mt-1 truncate text-xs text-slate-700" title={p.file.name}>{p.file.name}</div>
                    <div className="text-xs text-slate-500">{fmtSize(p.file.size)}</div>
                    <button type="button" aria-label={`Remove ${p.file.name} from upload`} onClick={() => removeFile(p.key)}
                      className="absolute right-1 top-1 inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-slate-700 shadow ring-1 ring-slate-200 hover:bg-red-50 hover:text-red-700"><X size={14} /></button>
                  </li>
                ))}
              </ul>
            )}
            {previews.length > 0 && (
              <div className="mt-3 flex items-center gap-2">
                <ImagePlus size={16} className="shrink-0 text-slate-400" aria-hidden="true" />
                <input className={inputCls} aria-label="Photo caption" placeholder="Caption for these photos (optional)" value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={200} />
              </div>
            )}
          </div>
        </div>
      </section>

      {dup && (
        <div role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          <div className="flex items-start gap-2"><AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" /><div><strong className="font-semibold">Possible duplicate.</strong> {dup}</div></div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className={btnPrimary} disabled={busy} onClick={() => submit(undefined, true)}>Save anyway</button>
            <button type="button" className={btnSecondary} onClick={() => setDup(null)}>Cancel</button>
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <button type="submit" className={`${btnPrimary} min-h-11`} disabled={busy}>{busy ? 'Saving...' : editing ? 'Save changes' : 'Save observation'}</button>
        {onCancel && <button type="button" className={`${btnSecondary} min-h-11`} onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}

export function Modal({ title, onClose, children, wide = true }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);
  useEffect(() => { closeRef.current?.focus(); }, []);
  const titleId = useId();
  return (
    <div className="no-print fixed inset-0 z-40 flex items-start justify-center overflow-y-auto bg-slate-900/50 p-3 sm:p-4" role="dialog" aria-modal="true" aria-labelledby={titleId}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`my-4 w-full ${wide ? 'max-w-3xl' : 'max-w-xl'} rounded-xl bg-white p-4 shadow-xl sm:p-5`}>
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 id={titleId} className="text-lg font-semibold text-slate-900">{title}</h2>
          <button ref={closeRef} className={`${btnSecondary} ${btnSmall}`} onClick={onClose} aria-label="Close">Close</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export type { Photo };
