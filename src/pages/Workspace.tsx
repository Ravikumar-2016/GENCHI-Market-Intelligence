import { useEffect, useState, type FormEvent } from 'react';
import { api, ApiError, useFetch } from '../api';
import { ObservationForm } from '../components';
import type { Comment, Mission, MissionDetail, Observation } from '../types';
import { Badge, Card, DemoTag, Empty, ErrorBanner, Field, Loading, PageTitle, ProgressBar, Table, btnPrimary, btnSecondary, btnSmall, fmtMoney, inputCls, td } from '../ui';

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

  useEffect(() => {
    if (!missionId && missions.data) {
      const first = missions.data.find((m) => m.status === 'active') ?? missions.data[0];
      if (first) setMissionId(String(first.id));
    }
  }, [missions.data, missionId]);

  const refresh = () => { detail.reload(); obs.reload(); missions.reload(); };

  async function setTask(id: number, status: string) {
    setMsg(null); setOk(null);
    try { await api.patch(`/api/tasks/${id}`, { status }); refresh(); }
    catch (e) { setMsg((e as Error).message); }
  }
  async function setMissionStatus(status: string) {
    setMsg(null); setOk(null);
    try { await api.patch(`/api/missions/${missionId}/status`, { status }); setOk(`Mission marked ${status}.`); refresh(); }
    catch (e) { setMsg((e as Error).message); }
  }
  async function addComment(e: FormEvent) {
    e.preventDefault(); setCErr({});
    try { await api.post(`/api/missions/${missionId}/comments`, { body: comment, author }); setComment(''); comments.reload(); }
    catch (err) { if (err instanceof ApiError && err.errors) setCErr(err.errors); else setMsg((err as Error).message); }
  }

  const m = detail.data;
  const canRecord = m && (m.status === 'active' || m.status === 'draft');
  return (
    <div>
      <PageTitle title="KUROKO Workspace" subtitle="Read the research brief, record what you see in the stores, add photos and comments, and update progress." />
      <Card className="mb-4">
        <Field label="Research mission">
          <select className={inputCls} value={missionId} onChange={(e) => { setMissionId(e.target.value); setMsg(null); setOk(null); }}>
            <option value="">Select a mission</option>
            {missions.data?.map((x) => <option key={x.id} value={x.id}>{x.title} ({x.status})</option>)}
          </select>
        </Field>
      </Card>
      {!missionId ? <Empty>Select a mission to begin. If there are none, create one under Research Missions.</Empty> : !m ? <Loading error={detail.loading ? null : detail.error} /> : (
        <div className="space-y-4">
          {msg && <ErrorBanner message={msg} />}
          {ok && <div role="status" className="rounded-md border border-green-200 bg-green-50 p-3 text-sm text-green-800">{ok}</div>}
          <div className="grid gap-4 lg:grid-cols-3">
            <Card title="Research brief" className="lg:col-span-2">
              <h3 className="font-semibold">{m.title}{m.is_demo ? <DemoTag /> : null}</h3>
              <p className="text-sm text-slate-600">{m.company} - {m.city}, {m.country} - deadline {m.deadline} - <Badge value={m.status} /></p>
              <h4 className="mt-3 text-sm font-semibold">Objective</h4><p className="whitespace-pre-wrap text-sm">{m.objective}</p>
              <h4 className="mt-3 text-sm font-semibold">Instructions</h4><p className="whitespace-pre-wrap text-sm">{m.instructions || 'No special instructions.'}</p>
            </Card>
            <Card title="Mission progress">
              <ProgressBar pct={m.progress_pct} />
              <p className="mt-2 text-sm text-slate-600">{m.coverage.tasksCompleted} of {m.coverage.tasksTotal} store tasks completed.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {m.status === 'active' && <button className={btnPrimary} onClick={() => setMissionStatus('completed')}>Mark mission completed</button>}
                {m.status === 'draft' && <button className={btnSecondary} onClick={() => setMissionStatus('active')}>Start mission</button>}
                {m.status === 'completed' && <button className={btnSecondary} onClick={() => setMissionStatus('active')}>Re-open mission</button>}
              </div>
            </Card>
          </div>

          <Card title="Store tasks">
            <Table head={['Store', 'Status', 'Observations', 'Update']}>
              {m.tasks.map((t) => (
                <tr key={t.id}>
                  <td className={td}>{t.store_name}</td><td className={td}><Badge value={t.status} /></td><td className={td}>{t.observation_count}</td>
                  <td className={`${td} whitespace-nowrap`}>
                    {t.status !== 'in_progress' && t.status !== 'completed' && <button className={`${btnSecondary} ${btnSmall}`} onClick={() => setTask(t.id, 'in_progress')}>Start</button>}{' '}
                    {t.status !== 'completed' && <button className={`${btnPrimary} ${btnSmall}`} onClick={() => setTask(t.id, 'completed')}>Mark completed</button>}
                    {t.status === 'completed' && <button className={`${btnSecondary} ${btnSmall}`} onClick={() => setTask(t.id, 'in_progress')}>Re-open</button>}
                  </td>
                </tr>
              ))}
            </Table>
          </Card>

          <Card title="Record a store observation">
            {!canRecord ? <Empty>This mission is {m.status}; observations can only be added to draft or active missions.</Empty> : (
              <ObservationForm key={m.id} missions={missions.data ?? []} fixedMission={m.id} storeOptions={m.tasks.map((t) => t.store_name)} defaultCategory={m.category}
                onSaved={(o) => { setOk(`Saved: ${o.product_name} at ${o.store_name}.`); setMsg(null); refresh(); }} />
            )}
          </Card>

          <Card title={`Observations recorded for this mission (${obs.data?.length ?? 0})`}>
            {!obs.data || obs.data.length === 0 ? <Empty>No observations yet.</Empty> : (
              <Table head={['Date', 'Store', 'Product', 'Brand', 'Price', 'Stock', 'Photos']}>
                {obs.data.slice(0, 15).map((o) => (
                  <tr key={o.id}><td className={td}>{o.observed_on}</td><td className={td}>{o.store_name}</td><td className={td}>{o.product_name}</td><td className={td}>{o.brand}</td>
                    <td className={td}>{fmtMoney(o.price, o.currency)}</td><td className={td}><Badge value={o.stock} /></td><td className={td}>{o.photo_count}</td></tr>
                ))}
              </Table>
            )}
            {obs.data && obs.data.length > 15 && <p className="mt-2 text-xs text-slate-500">Showing the latest 15. See Store Observations for all.</p>}
          </Card>

          <Card title="Comments to the research team">
            <form onSubmit={addComment} className="grid gap-2 md:grid-cols-4">
              <div className="md:col-span-1"><Field label="Your name" error={cErr.author}><input className={inputCls} value={author} onChange={(e) => setAuthor(e.target.value)} placeholder="KUROKO" /></Field></div>
              <div className="md:col-span-3"><Field label="Comment" error={cErr.body}><textarea className={inputCls} rows={2} value={comment} onChange={(e) => setComment(e.target.value)} /></Field></div>
              <div><button className={btnPrimary}>Add comment</button></div>
            </form>
            <ul className="mt-3 space-y-2 text-sm">
              {comments.data?.map((c) => (
                <li key={c.id} className="flex items-start justify-between gap-2 rounded bg-slate-50 p-2">
                  <div><span className="font-medium">{c.author}</span> <span className="text-xs text-slate-500">{c.created_at}</span><p>{c.body}</p></div>
                  <button className="text-xs text-red-600 hover:underline" onClick={async () => { await api.del(`/api/comments/${c.id}`); comments.reload(); }}>Delete</button>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      )}
    </div>
  );
}
