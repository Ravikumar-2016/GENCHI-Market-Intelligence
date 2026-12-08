import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, ImageIcon, Images, Trash2, UploadCloud, X } from 'lucide-react';
import { api, ApiError, qs, useFetch } from '../api';
import type { Mission, Observation, Photo } from '../types';
import { Card, Empty, ErrorBanner, Field, Loading, PageTitle, btnDanger, btnPrimary, btnSecondary, btnSmall, confirmDialog, inputCls, toast } from '../ui';

const ALLOWED = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_BYTES = 5 * 1024 * 1024;
const MAX_FILES = 5;

function Previews({ files }: { files: File[] }) {
  const [urls, setUrls] = useState<string[]>([]);
  useEffect(() => {
    const u = files.map((f) => URL.createObjectURL(f));
    setUrls(u);
    return () => u.forEach((x) => URL.revokeObjectURL(x));
  }, [files]);
  if (!files.length) return null;
  return (
    <div className="flex flex-wrap gap-2" aria-label="Selected photographs">
      {files.map((f, i) => (
        <figure key={`${f.name}${i}`} className="w-24 text-[11px] text-slate-600">
          {urls[i] ? <img src={urls[i]} alt={`Preview of ${f.name}`} className="h-20 w-24 rounded-lg border border-slate-200 object-cover" /> : <div className="h-20 w-24 rounded-lg bg-slate-100" />}
          <figcaption className="mt-1 truncate" title={f.name}>{f.name}</figcaption>
        </figure>
      ))}
    </div>
  );
}

export default function Evidence() {
  const [f, setF] = useState({ mission_id: '', q: '' });
  const missions = useFetch<Mission[]>('/api/missions');
  const photos = useFetch<Photo[]>(`/api/photos${qs(f)}`);
  const obs = useFetch<Observation[]>(`/api/observations${qs({ mission_id: f.mission_id })}`);
  const [obsId, setObsId] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [caption, setCaption] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [viewIdx, setViewIdx] = useState<number | null>(null);
  const [fileKey, setFileKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const list = photos.data ?? [];

  function pickFiles(picked: File[]) {
    setMsg(null);
    if (picked.length > MAX_FILES) { setMsg(`Choose at most ${MAX_FILES} photographs at a time.`); setFiles([]); setFileKey((k) => k + 1); return; }
    const bad = picked.find((x) => !ALLOWED.includes(x.type));
    if (bad) { setMsg(`"${bad.name}" is not a supported image type. Use JPEG, PNG, WebP or GIF.`); setFiles([]); setFileKey((k) => k + 1); return; }
    const big = picked.find((x) => x.size > MAX_BYTES);
    if (big) { setMsg(`"${big.name}" is larger than 5 MB.`); setFiles([]); setFileKey((k) => k + 1); return; }
    setFiles(picked);
  }

  async function attach(e: FormEvent) {
    e.preventDefault(); setMsg(null);
    if (!obsId) return setMsg('Choose the store observation these photos belong to.');
    if (!files.length) return setMsg('Choose at least one image file.');
    const fd = new FormData();
    files.forEach((x) => fd.append('photos', x)); fd.append('caption', caption);
    setBusy(true);
    try {
      await api.upload(`/api/observations/${obsId}/photos`, fd);
      toast.success(`${files.length} photo(s) attached.`);
      setFiles([]); setCaption(''); setFileKey((k) => k + 1); photos.reload(); obs.reload();
    } catch (err) {
      const m = err instanceof ApiError ? err.message : 'Upload failed.';
      setMsg(m); toast.error(m);
    } finally { setBusy(false); }
  }
  async function remove(p: Photo) {
    const yes = await confirmDialog({ title: 'Delete photo', message: `Delete this photo of ${p.product_name}? The file will be removed.`, confirmLabel: 'Delete' });
    if (!yes) return;
    try {
      await api.del(`/api/photos/${p.id}`); toast.success('Photo deleted.');
      setViewIdx(null); photos.reload(); obs.reload();
    } catch (err) { toast.error(err instanceof ApiError ? err.message : 'Could not delete the photo.'); }
  }
  async function saveCaption(p: Photo, c: string) {
    try { await api.patch(`/api/photos/${p.id}`, { caption: c }); toast.success('Caption saved.'); photos.reload(); }
    catch (err) { toast.error(err instanceof ApiError ? err.message : 'Could not save the caption.'); }
  }

  const view = viewIdx !== null ? list[viewIdx] ?? null : null;
  const step = useCallback((d: number) => setViewIdx((i) => (i === null || !list.length ? i : (i + d + list.length) % list.length)), [list.length]);
  useEffect(() => {
    if (viewIdx === null) return;
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setViewIdx(null);
      else if (e.key === 'ArrowLeft') step(-1);
      else if (e.key === 'ArrowRight') step(1);
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [viewIdx, step]);

  return (
    <div>
      <PageTitle title="Evidence" icon={Images} subtitle="Product photographs stored locally and linked to specific store observations." />
      <Card title="Attach photographs to an observation" subtitle="Pick an observation, then choose up to 5 images (5 MB each)." className="mb-4">
        {msg && <ErrorBanner message={msg} />}
        <form onSubmit={attach} className="grid gap-3 md:grid-cols-2">
          <Field label="Mission">
            <select className={inputCls} value={f.mission_id} onChange={(e) => { setF((s) => ({ ...s, mission_id: e.target.value })); setObsId(''); }}>
              <option value="">All missions</option>{missions.data?.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}
            </select>
          </Field>
          <Field label="Store observation" required>
            <select className={inputCls} value={obsId} onChange={(e) => setObsId(e.target.value)}>
              <option value="">Select an observation</option>
              {obs.data?.map((o) => <option key={o.id} value={o.id}>{o.observed_on} - {o.product_name} @ {o.store_name} ({o.photo_count} photos)</option>)}
            </select>
          </Field>
          <Field label="Photographs" required hint="JPEG, PNG, WebP or GIF, up to 5 files, 5 MB each.">
            <input key={fileKey} type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif" className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-sm file:font-medium" onChange={(e) => pickFiles(Array.from(e.target.files || []))} />
          </Field>
          <Field label="Caption (optional)"><input className={inputCls} value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={200} /></Field>
          {files.length > 0 && <div className="md:col-span-2"><Previews files={files} /></div>}
          <div><button className={btnPrimary} disabled={busy}><UploadCloud size={16} aria-hidden="true" />{busy ? 'Uploading...' : 'Upload and attach'}</button></div>
        </form>
      </Card>

      <Card title={`Photo library${photos.data ? ` (${photos.data.length})` : ''}`}>
        <input className={`${inputCls} mb-4 max-w-sm`} placeholder="Search by product, store or caption" aria-label="Search photos" value={f.q} onChange={(e) => setF((s) => ({ ...s, q: e.target.value }))} />
        {!photos.data ? <Loading error={photos.loading ? null : photos.error} /> : photos.data.length === 0 ? (
          <Empty icon={ImageIcon}>{f.q || f.mission_id ? 'No photographs match these filters.' : 'No photographs yet. Attach images to a store observation using the form above.'}</Empty>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {photos.data.map((p, i) => (
              <li key={p.id} className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white">
                <button onClick={() => setViewIdx(i)} className="block w-full" aria-label={`Open photo of ${p.product_name}`}>
                  <img src={p.url} alt={p.caption || `${p.product_name} at ${p.store_name}`} loading="lazy" className="h-40 w-full object-cover" />
                </button>
                <div className="flex flex-1 flex-col gap-1 p-3 text-xs">
                  <div className="text-sm font-semibold text-slate-800">{p.product_name} <span className="font-normal text-slate-500">({p.brand})</span></div>
                  <div className="text-slate-600">{p.store_name} - {p.observed_on}</div>
                  <Link to={`/missions/${p.mission_id}`} className="block truncate text-indigo-700 hover:underline">{p.mission_title}</Link>
                  <CaptionEdit p={p} onSave={saveCaption} />
                  <div className="mt-auto pt-2"><button className={`${btnDanger} ${btnSmall}`} onClick={() => void remove(p)}>Delete</button></div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
      {view && (
        <div className="no-print fixed inset-0 z-40 flex items-center justify-center overflow-y-auto bg-slate-900/70 p-4" role="dialog" aria-modal="true" aria-label={`${view.product_name} at ${view.store_name}`} onClick={() => setViewIdx(null)}>
          <div className="w-full max-w-4xl rounded-xl bg-white p-4 shadow-xl sm:p-5" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">{view.product_name} at {view.store_name}</h2>
                <p className="text-xs text-slate-500">{view.brand} - {view.observed_on} - {view.mission_title} - photo {(viewIdx ?? 0) + 1} of {list.length}</p>
              </div>
              <button className={`${btnSecondary} ${btnSmall}`} onClick={() => setViewIdx(null)} aria-label="Close"><X size={14} aria-hidden="true" />Close</button>
            </div>
            <div className="flex items-center gap-2">
              <button className={btnSecondary} onClick={() => step(-1)} aria-label="Previous photo" disabled={list.length < 2}><ChevronLeft size={18} aria-hidden="true" /></button>
              <img src={view.url} alt={view.caption || view.product_name} className="mx-auto max-h-[65vh] min-w-0 flex-1 rounded object-contain" />
              <button className={btnSecondary} onClick={() => step(1)} aria-label="Next photo" disabled={list.length < 2}><ChevronRight size={18} aria-hidden="true" /></button>
            </div>
            <p className="mt-3 text-sm text-slate-700">{view.caption || 'No caption'}</p>
            <div className="mt-2 text-xs text-slate-500">Use the left and right arrow keys to browse, Escape to close.</div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Link to={`/missions/${view.mission_id}`} className={`${btnSecondary} ${btnSmall}`}>Open mission</Link>
              <button className={`${btnDanger} ${btnSmall}`} onClick={() => void remove(view)}><Trash2 size={14} aria-hidden="true" />Delete photo</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function CaptionEdit({ p, onSave }: { p: Photo; onSave: (p: Photo, c: string) => void }) {
  const [v, setV] = useState(p.caption);
  useEffect(() => setV(p.caption), [p.caption]);
  return (
    <div className="flex gap-1">
      <input className="w-full rounded-md border border-slate-300 px-2 py-1 text-xs" aria-label="Caption" value={v} onChange={(e) => setV(e.target.value)} placeholder="Caption" maxLength={200} />
      {v !== p.caption && <button className={`${btnSecondary} ${btnSmall}`} onClick={() => onSave(p, v)}>Save</button>}
    </div>
  );
}
