import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { CalendarDays, ChevronDown, ChevronUp, ClipboardList, Tag } from 'lucide-react';
import { api, ApiError, useFetch } from '../api';
import { ObservationForm } from '../components';
import type { Comment, Mission, MissionDetail, Observation } from '../types';
import { Badge, Card, DemoTag, Empty, ErrorBanner, Field, Loading, PageTitle, ProgressBar, Table, btnPrimary, btnSecondary, confirmDialog, fmtMoney, inputCls, td, toast } from '../ui';

const tapBtn = 'min-h-11 sm:min-h-9';
const RECORD_FIELDS = [
  'Store name and location',
  'Product name, brand and category',
  'Shelf price and currency',
  'Pack size and unit (for price per unit)',
  'Stock: in stock, low stock or out of stock',
  'Shelf placement (eye level, end-cap, ...)',
  'Any promotional offer',
  'Photos of the shelf and the price tag',
  'Notes about anything unusual',
];

export default function Workspace() {
  const missions = useFetch<Mission[]>('/api/missions');
  const [missionId, setMissionId] = useState<string>('');
  const detail = useFetch<MissionDetail>(missionId ? `/api/missions/${missionId}` : null);
  const obs = useFetch<Observation[]>(missionId ? `/api/observations?mission_id=${missionId}` : null);
  const comments = useFetch<Comment[]>(missionId ? `/api/missions/${missionId}/comments` : null);
  const [msg, setMsg] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [comment, setComment] = useState('');
  const [author, setAuthor] = useState('');
  const [cErr, setCErr] = useState<Record<string, string>>({});
  const [briefOpen, setBriefOpen] = useState(true);
  const [prefill, setPrefill] = useState<{ name: string; nonce: number } | null>(null);
  const noticeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!missionId && missions.data) {
      const first = missions.data.find((m) => m.status === 'active') ?? missions.data[0];
      if (first) setMissionId(String(first.id));
    }
  }, [missions.data, missionId]);

  useEffect(() => { if (msg || ok) noticeRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [msg, ok]);

  const refresh = () => { detail.reload(); obs.reload(); missions.reload(); };
  const brands = useMemo(() => [...new Set((obs.data ?? []).map((o) => o.brand))].sort(), [obs.data]);

  async function setTask(id: number, status: string) {
    setMsg(null); setOk(null);
    try { await api.patch(`/api/tasks/${id}`, { status }); toast.success('Store task updated.'); refresh(); }
    catch (e) { setMsg((e as Error).message); }
  }
  async function setMissionStatus(status: string) {
    setMsg(null); setOk(null);
    try { await api.patch(`/api/missions/${missionId}/status`, { status }); setOk(`Mission marked ${status}.`); toast.success('Mission status updated.'); refresh(); }
    catch (e) { setMsg((e as Error).message); }
  }
  async function addComment(e: FormEvent) {
    e.preventDefault(); setCErr({});
    try { await api.post(`/api/missions/${missionId}/comments`, { body: comment, author }); setComment(''); toast.success('Comment added.'); comments.reload(); }
    catch (err) { if (err instanceof ApiError && err.errors) setCErr(err.errors); else setMsg((err as Error).message); }
  }
  async function deleteComment(c: Comment) {
    if (!(await confirmDialog({ title: 'Delete comment', message: 'Delete this comment?', confirmLabel: 'Delete comment' }))) return;
    try { await api.del(`/api/comments/${c.id}`); toast.success('Comment deleted.'); comments.reload(); }
    catch (err) { setMsg((err as Error).message); }
  }
  function chooseStore(name: string) {
    setPrefill({ name, nonce: Date.now() });
    document.getElementById('record-observation')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  const m = detail.data;
  const canRecord = m && (m.status === 'active' || m.status === 'draft');
  const openTasks = m ? m.tasks.filter((t) => t.status !== 'completed').length : 0;

  return (
    <div>
      <PageTitle icon={ClipboardList} title="KUROKO Workspace" subtitle="Read the research brief, record what you see in the stores, add photos and comments, and update progress." />
      <Card className="mb-4">
        <Field label="Research mission">
          <select className={`${inputCls} min-h-11 sm:min-h-0`} value={missionId} onChange={(e) => { setMissionId(e.target.value); setMsg(null); setOk(null); setPrefill(null); }}>
            <option value="">Select a mission</option>
            {missions.data?.map((x) => <option key={x.id} value={x.id}>{x.title} ({x.status})</option>)}
          </select>
        </Field>
      </Card>
      {!missionId ? <Empty icon={ClipboardList}>Select a mission to begin. If there are none, create one under Research Missions.</Empty> : !m ? <Loading error={detail.loading ? null : detail.error} /> : (
        <div className="space-y-4">
          <div ref={noticeRef} className="scroll-mt-20 empty:hidden">
            {msg && <ErrorBanner message={msg} />}
            {ok && !ok.startsWith('Saved:') && <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{ok}</div>}
          </div>

          <section className="rounded-xl border-2 border-indigo-200 bg-white shadow-sm" aria-labelledby="brief-title">
            <div className="flex items-start justify-between gap-3 border-b border-indigo-100 bg-indigo-50/60 px-4 py-3 sm:px-5">
              <div className="min-w-0">
                <h2 id="brief-title" className="text-sm font-semibold text-indigo-900">Research brief</h2>
                <p className="mt-1 break-words text-base font-semibold text-slate-900">{m.title}{m.is_demo ? <DemoTag /> : null}</p>
              </div>
              <button type="button" className={`${btnSecondary} ${tapBtn} shrink-0 lg:hidden`} aria-expanded={briefOpen} aria-controls="brief-details" onClick={() => setBriefOpen((o) => !o)}>
                {briefOpen ? <><ChevronUp size={16} aria-hidden="true" />Hide details</> : <><ChevronDown size={16} aria-hidden="true" />Show details</>}
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-4 pt-3 text-sm text-slate-600 sm:px-5">
              <Badge value={m.status} />
              <span className="inline-flex items-center gap-1.5"><CalendarDays size={14} aria-hidden="true" />Deadline {m.deadline}</span>
              <span className="inline-flex items-center gap-1.5"><Tag size={14} aria-hidden="true" />{m.category}</span>
              <span>{m.company} - {m.city}, {m.country}</span>
            </div>
            <div id="brief-details" className={`${briefOpen ? 'grid' : 'hidden lg:grid'} gap-4 px-4 pb-4 pt-3 sm:px-5 lg:grid-cols-2`}>
              <div><h3 className="text-sm font-semibold text-slate-900">Objective</h3><p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{m.objective}</p></div>
              <div><h3 className="text-sm font-semibold text-slate-900">Instructions</h3><p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{m.instructions || 'No special instructions.'}</p></div>
            </div>
          </section>

          <Card title="Mission progress">
            <ProgressBar pct={m.progress_pct} label="Mission progress" />
            <p className="mt-2 text-sm text-slate-600">{m.coverage.tasksCompleted} of {m.coverage.tasksTotal} store tasks completed.</p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {m.status === 'active' && <button className={`${btnPrimary} ${tapBtn}`} onClick={() => setMissionStatus('completed')}>Mark mission completed</button>}
              {m.status === 'draft' && <button className={`${btnSecondary} ${tapBtn}`} onClick={() => setMissionStatus('active')}>Start mission</button>}
              {m.status === 'completed' && <button className={`${btnSecondary} ${tapBtn}`} onClick={() => setMissionStatus('active')}>Re-open mission</button>}
              {m.status === 'active' && openTasks > 0 && <span className="text-xs text-slate-500">{openTasks} store task(s) still open; complete them first.</span>}
              {m.status === 'cancelled' && <span className="text-sm text-slate-600">This mission was cancelled.</span>}
            </div>
          </Card>

          <Card title="Store tasks" subtitle="Tap a store name to record an observation for it." flush>
            {m.tasks.length === 0 ? <div className="p-5"><Empty>This mission has no store tasks.</Empty></div> : (
              <Table head={['Store', 'Status', 'Observations', 'Update']} caption="Store task checklist">
                {m.tasks.map((t) => (
                  <tr key={t.id}>
                    <td className={td}>
                      {canRecord
                        ? <button type="button" className="min-h-11 text-left font-medium text-indigo-700 underline-offset-2 hover:underline sm:min-h-0" onClick={() => chooseStore(t.store_name)}>{t.store_name}</button>
                        : t.store_name}
                    </td>
                    <td className={td}><Badge value={t.status} /></td>
                    <td className={`${td} tabular-nums`}>{t.observation_count}</td>
                    <td className={td}>
                      <div className="flex flex-wrap gap-2">
                        {t.status !== 'in_progress' && t.status !== 'completed' && <button className={`${btnSecondary} ${tapBtn}`} onClick={() => setTask(t.id, 'in_progress')}>Start</button>}
                        {t.status !== 'completed' && <button className={`${btnPrimary} ${tapBtn}`} onClick={() => setTask(t.id, 'completed')}>Mark completed</button>}
                        {t.status === 'completed' && <button className={`${btnSecondary} ${tapBtn}`} onClick={() => setTask(t.id, 'in_progress')}>Re-open</button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </Table>
            )}
          </Card>

          <div id="record-observation" className="grid scroll-mt-4 gap-4 lg:grid-cols-3">
            <Card title="What to record" className="lg:order-2 lg:self-start">
              <ul className="list-disc space-y-1 pl-5 text-sm text-slate-700">
                {RECORD_FIELDS.map((r) => <li key={r}>{r}</li>)}
              </ul>
              {m.instructions && <p className="mt-3 rounded-lg bg-slate-50 p-2 text-xs text-slate-600">Check the research brief above for mission-specific instructions.</p>}
            </Card>
            <Card title="Record a store observation" className="lg:order-1 lg:col-span-2">
              {!canRecord && (
                <div role="status" className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                  This mission is {m.status}, so new observations cannot be added. {m.status === 'completed' ? 'Re-open the mission above to record more.' : 'Choose another mission to record observations.'}
                </div>
              )}
              <fieldset disabled={!canRecord} className={canRecord ? '' : 'opacity-60'}>
                <ObservationForm key={m.id} missions={missions.data ?? []} fixedMission={m.id} storeOptions={m.tasks.map((t) => t.store_name)} brandOptions={brands}
                  categoryOptions={[m.category]} defaultCategory={m.category} prefillStore={prefill}
                  onSaved={(o, info) => { setOk(info?.photoError ? null : `Saved: ${o.product_name} at ${o.store_name}.`); setMsg(null); refresh(); }} />
              </fieldset>
            </Card>
          </div>

          <Card title={`Observations recorded for this mission (${obs.data?.length ?? 0})`} flush>
            {!obs.data || obs.data.length === 0 ? <div className="p-5"><Empty>No observations yet.</Empty></div> : (
              <Table head={['Date', 'Store', 'Product', 'Price', 'Stock', 'Photos']} caption="Latest observations for this mission">
                {obs.data.slice(0, 15).map((o) => (
                  <tr key={o.id}>
                    <td className={`${td} whitespace-nowrap`}>{o.observed_on}</td>
                    <td className={td}>{o.store_name}</td>
                    <td className={td}>{o.product_name}<div className="text-xs text-slate-500">{o.brand}</div></td>
                    <td className={`${td} whitespace-nowrap`}>{fmtMoney(o.price, o.currency)}</td>
                    <td className={td}><Badge value={o.stock} /></td>
                    <td className={`${td} tabular-nums`}>{o.photo_count}</td>
                  </tr>
                ))}
              </Table>
            )}
            {obs.data && obs.data.length > 15 && <p className="px-5 pb-4 text-xs text-slate-500">Showing the latest 15. See Store Observations for all.</p>}
          </Card>

          <Card title="Comments to the research team">
            <form onSubmit={addComment} className="grid gap-3 md:grid-cols-4">
              <div className="md:col-span-1"><Field label="Your name" error={cErr.author}><input className={inputCls} value={author} onChange={(e) => setAuthor(e.target.value)} placeholder="KUROKO" /></Field></div>
              <div className="md:col-span-3"><Field label="Comment" error={cErr.body}><textarea className={inputCls} rows={2} value={comment} onChange={(e) => setComment(e.target.value)} /></Field></div>
              <div><button className={`${btnPrimary} ${tapBtn}`}>Add comment</button></div>
            </form>
            {comments.data && comments.data.length === 0 && <p className="mt-3 text-sm text-slate-500">No comments yet.</p>}
            <ul className="mt-3 space-y-2 text-sm">
              {comments.data?.map((c) => (
                <li key={c.id} className="flex items-start justify-between gap-2 rounded-lg bg-slate-50 p-3">
                  <div className="min-w-0"><span className="font-medium">{c.author}</span> <span className="text-xs text-slate-500">{c.created_at}</span><p className="mt-0.5 break-words">{c.body}</p></div>
                  <button className="min-h-11 shrink-0 px-2 text-xs font-medium text-red-700 hover:underline sm:min-h-0" onClick={() => deleteComment(c)}>Delete</button>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      )}
    </div>
  );
}
