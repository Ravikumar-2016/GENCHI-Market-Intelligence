import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { api, ApiError, qs, useFetch } from '../api';
import { Modal } from '../components';
import type { Mission, Observation, Photo } from '../types';
import { Card, Empty, ErrorBanner, Field, Loading, PageTitle, btnDanger, btnPrimary, btnSecondary, btnSmall, inputCls } from '../ui';

export default function Evidence() {
  const [f, setF] = useState({ mission_id: '', q: '' });
  const missions = useFetch<Mission[]>('/api/missions');
  const photos = useFetch<Photo[]>(`/api/photos${qs(f)}`);
  const obs = useFetch<Observation[]>(`/api/observations${qs({ mission_id: f.mission_id })}`);
  const [obsId, setObsId] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [caption, setCaption] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [view, setView] = useState<Photo | null>(null);
  const [fileKey, setFileKey] = useState(0);

  async function attach(e: FormEvent) {
    e.preventDefault(); setMsg(null); setOk(null);
    if (!obsId) return setMsg('Choose the store observation these photos belong to.');
    if (!files.length) return setMsg('Choose at least one image file.');
    const fd = new FormData();
    files.forEach((x) => fd.append('photos', x)); fd.append('caption', caption);
    try {
      await api.upload(`/api/observations/${obsId}/photos`, fd);
      setOk(`${files.length} photo(s) attached.`); setFiles([]); setCaption(''); setFileKey((k) => k + 1); photos.reload(); obs.reload();
    } catch (err) { setMsg(err instanceof ApiError ? err.message : 'Upload failed.'); }
  }
  async function remove(p: Photo) {
    if (!confirm('Delete this photo? The file will be removed.')) return;
    await api.del(`/api/photos/${p.id}`); photos.reload(); obs.reload();
  }
  async function saveCaption(p: Photo, caption: string) {
    await api.patch(`/api/photos/${p.id}`, { caption }); photos.reload();
  }

  return (
    <div>
      <PageTitle title="Evidence" subtitle="Product photographs stored locally and linked to specific store observations." />
      <Card title="Attach photographs to an observation" className="mb-4">
        {msg && <ErrorBanner message={msg} />}
        {ok && <div role="status" className="mb-3 rounded-md border border-green-200 bg-green-50 p-2 text-sm text-green-800">{ok}</div>}
        <form onSubmit={attach} className="grid gap-3 md:grid-cols-2">
          <Field label="Mission">
            <select className={inputCls} value={f.mission_id} onChange={(e) => { setF((s) => ({ ...s, mission_id: e.target.value })); setObsId(''); }}>
              <option value="">All missions</option>{missions.data?.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}
            </select>
          </Field>
          <Field label="Store observation *">
            <select className={inputCls} value={obsId} onChange={(e) => setObsId(e.target.value)}>
              <option value="">Select an observation</option>
              {obs.data?.map((o) => <option key={o.id} value={o.id}>{o.observed_on} - {o.product_name} @ {o.store_name} ({o.photo_count} photos)</option>)}
            </select>
          </Field>
          <Field label="Photographs *" hint="JPEG, PNG, WebP or GIF, up to 5 files, 5 MB each.">
            <input key={fileKey} type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif" className="block w-full text-sm" onChange={(e) => setFiles(Array.from(e.target.files || []))} />
          </Field>
          <Field label="Caption (optional)"><input className={inputCls} value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={200} /></Field>
          <div><button className={btnPrimary}>Upload and attach</button></div>
        </form>
      </Card>

      <Card title={`Photo library${photos.data ? ` (${photos.data.length})` : ''}`}>
        <input className={`${inputCls} mb-3 max-w-sm`} placeholder="Search by product, store or caption" aria-label="Search photos" value={f.q} onChange={(e) => setF((s) => ({ ...s, q: e.target.value }))} />
        {!photos.data ? <Loading error={photos.loading ? null : photos.error} /> : photos.data.length === 0 ? <Empty>No photographs yet.</Empty> : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {photos.data.map((p) => (
              <li key={p.id} className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                <button onClick={() => setView(p)} className="block w-full" aria-label={`Open photo of ${p.product_name}`}>
                  <img src={p.url} alt={p.caption || `${p.product_name} at ${p.store_name}`} loading="lazy" className="h-36 w-full object-cover" />
                </button>
                <div className="space-y-1 p-2 text-xs">
                  <div className="font-semibold text-slate-800">{p.product_name} <span className="font-normal text-slate-500">({p.brand})</span></div>
                  <div className="text-slate-600">{p.store_name} - {p.observed_on}</div>
                  <Link to={`/missions/${p.mission_id}`} className="block truncate text-indigo-700 hover:underline">{p.mission_title}</Link>
                  <CaptionEdit p={p} onSave={saveCaption} />
                  <button className={`${btnDanger} ${btnSmall}`} onClick={() => remove(p)}>Delete</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
      {view && (
        <Modal title={`${view.product_name} at ${view.store_name}`} onClose={() => setView(null)}>
          <img src={view.url} alt={view.caption || view.product_name} className="mx-auto max-h-[70vh] rounded" />
          <p className="mt-2 text-sm text-slate-600">{view.caption || 'No caption'} - observation of {view.observed_on}</p>
          <button className={`${btnSecondary} mt-2`} onClick={() => setView(null)}>Close</button>
        </Modal>
      )}
    </div>
  );
}

function CaptionEdit({ p, onSave }: { p: Photo; onSave: (p: Photo, c: string) => void }) {
  const [v, setV] = useState(p.caption);
  return (
    <div className="flex gap-1">
      <input className="w-full rounded border border-slate-300 px-1 py-0.5 text-xs" aria-label="Caption" value={v} onChange={(e) => setV(e.target.value)} placeholder="Caption" maxLength={200} />
      {v !== p.caption && <button className={`${btnSecondary} ${btnSmall}`} onClick={() => onSave(p, v)}>Save</button>}
    </div>
  );
}
