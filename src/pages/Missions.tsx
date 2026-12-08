import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, ApiError, qs, useFetch } from '../api';
import type { Comment, Mission, MissionDetail } from '../types';
import { Badge, Card, DemoTag, Empty, ErrorBanner, Field, Loading, PageTitle, ProgressBar, Table, btnDanger, btnPrimary, btnSecondary, btnSmall, inputCls, labelOf, td } from '../ui';

export function MissionsPage() {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const { data, error, loading, reload } = useFetch<Mission[]>(`/api/missions${qs({ q, status })}`);
  const [msg, setMsg] = useState<string | null>(null);

  async function remove(m: Mission) {
    if (!confirm(`Delete mission "${m.title}" with its ${m.observation_count} observations, photos and comments? This cannot be undone.`)) return;
    try { await api.del(`/api/missions/${m.id}`); setMsg(`Deleted "${m.title}".`); reload(); }
    catch (e) { setMsg((e as Error).message); }
  }

  return (
    <div>
      <PageTitle title="Research Missions" subtitle="Research requests from business customers, each with target stores and instructions."
        actions={<Link to="/missions/new" className={btnPrimary}>New mission</Link>} />
      <Card>
        <div className="mb-3 grid gap-2 md:grid-cols-3">
          <input className={inputCls} placeholder="Search title, company, city, category" aria-label="Search missions" value={q} onChange={(e) => setQ(e.target.value)} />
          <select className={inputCls} aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>{['draft', 'active', 'completed', 'cancelled'].map((s) => <option key={s} value={s}>{labelOf(s)}</option>)}
          </select>
        </div>
        {msg && <div role="status" className="mb-3 rounded bg-slate-100 p-2 text-sm">{msg}</div>}
        {!data ? <Loading error={loading ? null : error} /> : data.length === 0 ? <Empty>No missions match.</Empty> : (
          <Table head={['Mission', 'Company', 'Location', 'Category', 'Deadline', 'Status', 'Progress', 'Obs.', 'Actions']}>
            {data.map((m) => (
              <tr key={m.id}>
                <td className={td}><Link to={`/missions/${m.id}`} className="font-medium text-indigo-700 hover:underline">{m.title}</Link>{m.is_demo ? <DemoTag /> : null}</td>
                <td className={td}>{m.company}</td>
                <td className={td}>{m.city}, {m.country}</td>
                <td className={td}>{m.category}</td>
                <td className={`${td} whitespace-nowrap`}>{m.deadline}</td>
                <td className={td}><Badge value={m.status} /></td>
                <td className={`${td} w-40`}><ProgressBar pct={m.progress_pct} /></td>
                <td className={td}>{m.observation_count}</td>
                <td className={`${td} whitespace-nowrap`}>
                  <Link to={`/missions/${m.id}/edit`} className={`${btnSecondary} ${btnSmall}`}>Edit</Link>{' '}
                  <button className={`${btnDanger} ${btnSmall}`} onClick={() => remove(m)}>Delete</button>
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </div>
  );
}

const emptyForm = { title: '', company: '', objective: '', country: 'Japan', city: '', category: '', target_stores: '', instructions: '', deadline: '', status: 'draft' };

export function MissionFormPage() {
  const { id } = useParams();
  const nav = useNavigate();
  const editing = Boolean(id);
  const [f, setF] = useState<Record<string, string>>(emptyForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loadErr, setLoadErr] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    api.get<Mission>(`/api/missions/${id}`).then((m) => setF({
      title: m.title, company: m.company, objective: m.objective, country: m.country, city: m.city, category: m.category,
      target_stores: m.target_stores, instructions: m.instructions, deadline: m.deadline, status: m.status,
    })).catch((e: Error) => setLoadErr(e.message));
  }, [id]);

  const set = (k: string) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setErrors({}); setMessage(null);
    try {
      const saved = editing ? await api.put<Mission>(`/api/missions/${id}`, f) : await api.post<Mission>('/api/missions', f);
      nav(`/missions/${saved.id}`);
    } catch (err) {
      if (err instanceof ApiError) { setErrors(err.errors || {}); setMessage(err.errors ? 'Please correct the highlighted fields.' : err.message); }
      else setMessage('Network error. Please try again.');
    } finally { setBusy(false); }
  }

  if (loadErr) return <Loading error={loadErr} />;
  return (
    <div className="max-w-3xl">
      <PageTitle title={editing ? 'Edit research mission' : 'New research mission'} subtitle="Describe what the business customer wants to learn and which stores the KUROKO should visit." />
      <Card>
        <form onSubmit={submit} noValidate className="space-y-3">
          <ErrorBanner message={message} />
          <Field label="Mission title *" error={errors.title}><input className={inputCls} value={f.title} onChange={set('title')} maxLength={120} /></Field>
          <div className="grid gap-3 md:grid-cols-2">
            <Field label="Company name *" error={errors.company}><input className={inputCls} value={f.company} onChange={set('company')} /></Field>
            <Field label="Product category *" error={errors.category}><input className={inputCls} value={f.category} onChange={set('category')} placeholder="e.g. Beverages" /></Field>
            <Field label="Target country *" error={errors.country}><input className={inputCls} value={f.country} onChange={set('country')} /></Field>
            <Field label="Target city *" error={errors.city}><input className={inputCls} value={f.city} onChange={set('city')} /></Field>
            <Field label="Deadline *" error={errors.deadline}><input type="date" className={inputCls} value={f.deadline} onChange={set('deadline')} /></Field>
            <Field label="Mission status" error={errors.status}>
              <select className={inputCls} value={f.status} onChange={set('status')}>{['draft', 'active', 'completed', 'cancelled'].map((s) => <option key={s} value={s}>{labelOf(s)}</option>)}</select>
            </Field>
          </div>
          <Field label="Research objective *" error={errors.objective} hint="At least 10 characters."><textarea className={inputCls} rows={3} value={f.objective} onChange={set('objective')} maxLength={1000} /></Field>
          <Field label="Target stores * (one per line)" error={errors.target_stores} hint="Each store becomes a task for the KUROKO."><textarea className={inputCls} rows={4} value={f.target_stores} onChange={set('target_stores')} /></Field>
          <Field label="Research instructions" error={errors.instructions}><textarea className={inputCls} rows={4} value={f.instructions} onChange={set('instructions')} maxLength={2000} /></Field>
          <div className="flex gap-2">
            <button className={btnPrimary} disabled={busy}>{busy ? 'Saving...' : editing ? 'Save changes' : 'Create mission'}</button>
            <Link to={editing ? `/missions/${id}` : '/missions'} className={btnSecondary}>Cancel</Link>
          </div>
        </form>
      </Card>
    </div>
  );
}

export function MissionDetailPage() {
  const { id } = useParams();
  const { data: m, error, loading, reload } = useFetch<MissionDetail>(`/api/missions/${id}`);
  const comments = useFetch<Comment[]>(`/api/missions/${id}/comments`);
  const [msg, setMsg] = useState<string | null>(null);
  if (!m) return <Loading error={loading ? null : error} />;

  async function setStatus(status: string) {
    setMsg(null);
    try { await api.patch(`/api/missions/${id}/status`, { status }); reload(); }
    catch (e) { setMsg((e as Error).message); }
  }

  return (
    <div>
      <PageTitle title={m.title} subtitle={`${m.company} - ${m.city}, ${m.country} - ${m.category}`}
        actions={<>
          <Link to={`/missions/${m.id}/edit`} className={btnSecondary}>Edit</Link>
          <Link to={`/reports/${m.id}`} className={btnPrimary}>View report</Link>
        </>} />
      {m.is_demo ? <div className="mb-3 rounded-md bg-fuchsia-50 p-2 text-sm text-fuchsia-900">Demonstration mission with fictional data.</div> : null}
      {msg && <ErrorBanner message={msg} />}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Mission details" className="lg:col-span-2">
          <dl className="grid gap-x-4 gap-y-2 text-sm sm:grid-cols-2">
            <div><dt className="text-slate-500">Status</dt><dd><Badge value={m.status} /></dd></div>
            <div><dt className="text-slate-500">Deadline</dt><dd>{m.deadline}</dd></div>
            <div className="sm:col-span-2"><dt className="text-slate-500">Research objective</dt><dd className="whitespace-pre-wrap">{m.objective}</dd></div>
            <div className="sm:col-span-2"><dt className="text-slate-500">Instructions</dt><dd className="whitespace-pre-wrap">{m.instructions || '-'}</dd></div>
          </dl>
          <div className="mt-4 flex flex-wrap gap-2">
            {m.status !== 'active' && m.status !== 'completed' && <button className={btnSecondary} onClick={() => setStatus('active')}>Activate</button>}
            {m.status === 'active' && <button className={btnSecondary} onClick={() => setStatus('completed')}>Mark completed</button>}
            {m.status === 'completed' && <button className={btnSecondary} onClick={() => setStatus('active')}>Re-open</button>}
            {m.status !== 'cancelled' && <button className={btnDanger} onClick={() => setStatus('cancelled')}>Cancel mission</button>}
            <Link to="/workspace" className={btnSecondary}>Open in KUROKO workspace</Link>
          </div>
        </Card>
        <Card title="Progress">
          <ProgressBar pct={m.progress_pct} />
          <p className="mt-2 text-sm text-slate-600">{m.coverage.tasksCompleted} of {m.coverage.tasksTotal} store tasks completed. {m.coverage.visitedCount} of {m.coverage.targetCount} stores have observations. {m.observation_count} observations in total.</p>
          {m.coverage.extraStores.length > 0 && <p className="mt-2 text-xs text-amber-700">Observed outside the target list: {m.coverage.extraStores.join(', ')}</p>}
        </Card>
      </div>
      <Card title="Store tasks" className="mt-4">
        <Table head={['Store', 'Status', 'Observations', 'Completed at']}>
          {m.tasks.map((t) => (
            <tr key={t.id}><td className={td}>{t.store_name}</td><td className={td}><Badge value={t.status} /></td><td className={td}>{t.observation_count}</td><td className={td}>{t.completed_at ?? '-'}</td></tr>
          ))}
        </Table>
      </Card>
      <Card title="Worker comments" className="mt-4">
        {!comments.data || comments.data.length === 0 ? <Empty>No comments yet.</Empty> : (
          <ul className="space-y-2 text-sm">{comments.data.map((c) => <li key={c.id} className="rounded bg-slate-50 p-2"><span className="font-medium">{c.author}</span> <span className="text-xs text-slate-500">{c.created_at}</span><p>{c.body}</p></li>)}</ul>
        )}
      </Card>
    </div>
  );
}
