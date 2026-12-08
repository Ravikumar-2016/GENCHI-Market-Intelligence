import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, ClipboardList, Pencil, Plus, Search, Target, Trash2, Eye } from 'lucide-react';
import { api, ApiError, qs, useFetch } from '../api';
import type { Comment, Mission, MissionDetail } from '../types';
import { Badge, Card, DemoTag, Empty, ErrorBanner, Field, Loading, PageTitle, ProgressBar, Table, btnDanger, btnPrimary, btnSecondary, btnSmall, confirmDialog, inputCls, labelOf, td, toast, useUnsavedWarning } from '../ui';

const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const isOverdue = (deadline: string, status: string) => Boolean(deadline) && status !== 'completed' && status !== 'cancelled' && deadline < todayStr();

function Deadline({ deadline, status }: { deadline: string; status: string }) {
  const late = isOverdue(deadline, status);
  return (
    <span className={`inline-flex flex-wrap items-center gap-1.5 whitespace-nowrap ${late ? 'text-red-700' : ''}`}>
      {deadline || '-'}
      {late && <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-1.5 py-0.5 text-[11px] font-medium ring-1 ring-inset ring-red-200"><AlertTriangle size={11} aria-hidden="true" />Overdue</span>}
    </span>
  );
}

async function deleteMission(m: { id: number; title: string; observation_count: number }): Promise<boolean> {
  const ok = await confirmDialog({
    title: 'Delete mission?',
    message: `Delete mission "${m.title}" with its ${m.observation_count} observations, photos and comments? This cannot be undone.`,
    confirmLabel: 'Delete', danger: true,
  });
  if (!ok) return false;
  try { await api.del(`/api/missions/${m.id}`); toast.success(`Deleted "${m.title}".`); return true; }
  catch (e) { toast.error((e as Error).message); return false; }
}

export function MissionsPage() {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const { data, error, loading, reload } = useFetch<Mission[]>(`/api/missions${qs({ q, status })}`);
  const filtered = Boolean(q || status);

  async function remove(m: Mission) { if (await deleteMission(m)) reload(); }

  return (
    <div>
      <PageTitle icon={Target} title="Research Missions" subtitle="Research requests from business customers, each with target stores and instructions."
        actions={<Link to="/missions/new" className={btnPrimary}><Plus size={16} aria-hidden="true" />New mission</Link>} />
      <Card>
        <div className="mb-4 grid gap-2 sm:grid-cols-[1fr_12rem]">
          <div className="relative">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input className={`${inputCls} pl-9`} placeholder="Search title, company, city, category" aria-label="Search missions" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <select className={inputCls} aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>{['draft', 'active', 'completed', 'cancelled'].map((s) => <option key={s} value={s}>{labelOf(s)}</option>)}
          </select>
        </div>
        {!data ? <Loading error={loading ? null : error} /> : data.length === 0 ? (
          filtered ? (
            <Empty icon={Search} action={<button className={btnSecondary} onClick={() => { setQ(''); setStatus(''); }}>Clear filters</button>}>No missions match your search or filter.</Empty>
          ) : (
            <Empty icon={ClipboardList} action={<Link to="/missions/new" className={btnPrimary}><Plus size={16} aria-hidden="true" />Create a mission</Link>}>No research missions yet. Create one to define target stores and instructions for the KUROKO.</Empty>
          )
        ) : (
          <>
            <p className="mb-2 text-xs text-slate-500">{data.length} mission{data.length === 1 ? '' : 's'}</p>
            <Table caption="Research missions" head={['Mission', 'Company', 'Location', 'Category', 'Deadline', 'Status', 'Progress', 'Obs.', 'Actions']}>
              {data.map((m) => (
                <tr key={m.id} className="hover:bg-slate-50/60">
                  <td className={`${td} min-w-48`}><Link to={`/missions/${m.id}`} className="font-medium text-indigo-700 hover:underline">{m.title}</Link>{m.is_demo ? <DemoTag /> : null}</td>
                  <td className={td}>{m.company}</td>
                  <td className={td}>{m.city}, {m.country}</td>
                  <td className={td}>{m.category}</td>
                  <td className={td}><Deadline deadline={m.deadline} status={m.status} /></td>
                  <td className={td}><Badge value={m.status} /></td>
                  <td className={`${td} w-40 min-w-36`}><ProgressBar pct={m.progress_pct} label={`Progress of ${m.title}`} /></td>
                  <td className={`${td} tabular-nums`}>{m.observation_count}</td>
                  <td className={`${td} whitespace-nowrap`}>
                    <Link to={`/missions/${m.id}`} className={`${btnSecondary} ${btnSmall}`} aria-label={`View ${m.title}`}><Eye size={14} aria-hidden="true" />View</Link>{' '}
                    <Link to={`/missions/${m.id}/edit`} className={`${btnSecondary} ${btnSmall}`} aria-label={`Edit ${m.title}`}><Pencil size={14} aria-hidden="true" />Edit</Link>{' '}
                    <button className={`${btnDanger} ${btnSmall}`} aria-label="Delete" title={`Delete ${m.title}`} onClick={() => void remove(m)}><Trash2 size={14} aria-hidden="true" />Delete</button>
                  </td>
                </tr>
              ))}
            </Table>
          </>
        )}
      </Card>
    </div>
  );
}

const defaultDeadline = () => { const d = new Date(); d.setDate(d.getDate() + 14); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const makeEmptyForm = () => ({ title: '', company: '', objective: '', country: 'Japan', city: '', category: '', target_stores: '', instructions: '', deadline: defaultDeadline(), status: 'draft' });

export function MissionFormPage() {
  const { id } = useParams();
  const nav = useNavigate();
  const editing = Boolean(id);
  const [f, setF] = useState<Record<string, string>>(makeEmptyForm);
  const initial = useRef<Record<string, string>>(f);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const submitting = useRef(false);
  const formEl = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!id) return;
    api.get<Mission>(`/api/missions/${id}`).then((m) => {
      const v = {
        title: m.title, company: m.company, objective: m.objective, country: m.country, city: m.city, category: m.category,
        target_stores: m.target_stores, instructions: m.instructions, deadline: m.deadline, status: m.status,
      };
      initial.current = v; setF(v);
    }).catch((e: Error) => setLoadErr(e.message));
  }, [id]);

  const dirty = !saved && (Object.keys(f) as string[]).some((k) => f[k] !== initial.current[k]);
  useUnsavedWarning(dirty);
  const set = (k: string) => (e: { target: { value: string } }) => { setF((s) => ({ ...s, [k]: e.target.value })); setErrors((x) => { if (!x[k]) return x; const { [k]: _gone, ...rest } = x; return rest; }); };
  const back = editing ? `/missions/${id}` : '/missions';

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true); setErrors({}); setMessage(null);
    try {
      const res = editing ? await api.put<Mission>(`/api/missions/${id}`, f) : await api.post<Mission>('/api/missions', f);
      setSaved(true);
      toast.success(editing ? `Mission "${res.title}" updated.` : `Mission "${res.title}" created.`);
      nav(`/missions/${res.id}`);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrors(err.errors || {});
        setMessage(err.errors ? 'The mission was not saved. Please correct the fields marked in red.' : `The mission was not saved. ${err.message}`);
        toast.error(err.errors ? 'Mission not saved: some fields need attention.' : err.message);
      } else { const m = err instanceof Error ? err.message : 'unknown error'; setMessage(`The mission was not saved (${m}). Your entries are still in the form.`); toast.error('The mission was not saved.'); }
      setTimeout(() => {
        const bad = formEl.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
        (bad || formEl.current?.querySelector<HTMLElement>('[role="alert"]'))?.scrollIntoView({ block: 'center', behavior: 'smooth' });
        bad?.focus({ preventScroll: true });
      }, 50);
    } finally { submitting.current = false; setBusy(false); }
  }

  async function cancel() {
    if (dirty && !(await confirmDialog({ title: 'Discard changes?', message: 'You have unsaved changes. Leave this form and discard them?', confirmLabel: 'Discard', danger: true }))) return;
    nav(back);
  }

  if (loadErr) return <Loading error={loadErr} />;
  return (
    <div className="max-w-3xl">
      <PageTitle icon={Target} title={editing ? 'Edit research mission' : 'New research mission'} subtitle="Describe what the business customer wants to learn and which stores the KUROKO should visit." />
      <form ref={formEl} onSubmit={submit} noValidate className="space-y-4">
        <ErrorBanner message={message} />
        <p className="text-xs text-slate-500"><span className="text-red-500" aria-hidden="true">*</span> Required field</p>
        <Card title="Basics" subtitle="Who the research is for and where it takes place.">
          <div className="space-y-4">
            <Field label="Mission title" required error={errors.title}><input className={inputCls} value={f.title} onChange={set('title')} maxLength={120} /></Field>
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Company name" required error={errors.company}><input className={inputCls} value={f.company} onChange={set('company')} /></Field>
              <Field label="Product category" required error={errors.category}><input className={inputCls} value={f.category} onChange={set('category')} placeholder="e.g. Beverages" /></Field>
              <Field label="Target country" required error={errors.country}><input className={inputCls} value={f.country} onChange={set('country')} /></Field>
              <Field label="Target city" required error={errors.city}><input className={inputCls} value={f.city} onChange={set('city')} /></Field>
            </div>
          </div>
        </Card>
        <Card title="Research brief" subtitle="What should be learned, and by when.">
          <div className="space-y-4">
            <Field label="Research objective" required error={errors.objective} hint="At least 10 characters."><textarea className={inputCls} rows={3} value={f.objective} onChange={set('objective')} maxLength={1000} /></Field>
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Deadline" required error={errors.deadline}><input type="date" className={inputCls} value={f.deadline} onChange={set('deadline')} /></Field>
              <Field label="Mission status" error={errors.status}>
                <select className={inputCls} value={f.status} onChange={set('status')}>{['draft', 'active', 'completed', 'cancelled'].map((s) => <option key={s} value={s}>{labelOf(s)}</option>)}</select>
              </Field>
            </div>
          </div>
        </Card>
        <Card title="Target stores & instructions" subtitle="Where the KUROKO should go and what to record.">
          <div className="space-y-4">
            <Field label="Target stores (one per line)" required error={errors.target_stores} hint="Each store becomes a task for the KUROKO."><textarea className={inputCls} rows={4} value={f.target_stores} onChange={set('target_stores')} /></Field>
            <Field label="Research instructions" error={errors.instructions}><textarea className={inputCls} rows={4} value={f.instructions} onChange={set('instructions')} maxLength={2000} /></Field>
          </div>
        </Card>
        {message && <p role="alert" className="text-sm font-medium text-red-700">{message}</p>}
        <div className="flex flex-wrap gap-2">
          <button type="submit" className={btnPrimary} disabled={busy}>{busy ? 'Saving...' : editing ? 'Save changes' : 'Create mission'}</button>
          <button type="button" className={btnSecondary} onClick={() => void cancel()}>Cancel</button>
        </div>
      </form>
    </div>
  );
}

export function MissionDetailPage() {
  const { id } = useParams();
  const nav = useNavigate();
  const { data: m, error, loading, reload } = useFetch<MissionDetail>(`/api/missions/${id}`);
  const comments = useFetch<Comment[]>(`/api/missions/${id}/comments`);
  const [msg, setMsg] = useState<string | null>(null);
  if (!m) return <Loading error={loading ? null : error} />;

  async function setStatus(status: string, okText: string) {
    setMsg(null);
    try { await api.patch(`/api/missions/${id}/status`, { status }); toast.success(okText); reload(); }
    catch (e) { const t = (e as Error).message; setMsg(t); toast.error(t); }
  }

  async function cancelMission() {
    const ok = await confirmDialog({ title: 'Cancel this mission?', message: `Mark "${m!.title}" as cancelled? You can re-activate it later.`, confirmLabel: 'Cancel mission', danger: true });
    if (ok) await setStatus('cancelled', 'Mission cancelled.');
  }

  async function remove() {
    setMsg(null);
    if (await deleteMission(m!)) nav('/missions');
  }

  const late = isOverdue(m.deadline, m.status);
  return (
    <div>
      <PageTitle icon={Target} title={m.title} subtitle={`${m.company} - ${m.city}, ${m.country} - ${m.category}`}
        actions={<>
          <Link to={`/missions/${m.id}/edit`} className={btnSecondary}><Pencil size={16} aria-hidden="true" />Edit</Link>
          <button className={btnDanger} onClick={() => void remove()}><Trash2 size={16} aria-hidden="true" />Delete mission</button>
          <Link to={`/reports/${m.id}`} className={btnPrimary}>View report</Link>
        </>} />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Badge value={m.status} />
        {late && <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700 ring-1 ring-inset ring-red-200"><AlertTriangle size={12} aria-hidden="true" />Overdue since {m.deadline}</span>}
        {m.is_demo ? <DemoTag /> : null}
      </div>
      {m.is_demo ? <div className="mb-4 rounded-lg bg-fuchsia-50 p-3 text-sm text-fuchsia-900">Demonstration mission with fictional data.</div> : null}
      {msg && <ErrorBanner message={msg} />}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Mission details" className="lg:col-span-2">
          <dl className="grid gap-x-4 gap-y-3 text-sm sm:grid-cols-2">
            <div><dt className="text-slate-500">Status</dt><dd className="mt-0.5"><Badge value={m.status} /></dd></div>
            <div><dt className="text-slate-500">Deadline</dt><dd className="mt-0.5"><Deadline deadline={m.deadline} status={m.status} /></dd></div>
            <div className="sm:col-span-2"><dt className="text-slate-500">Research objective</dt><dd className="mt-0.5 whitespace-pre-wrap">{m.objective}</dd></div>
            <div className="sm:col-span-2"><dt className="text-slate-500">Instructions</dt><dd className="mt-0.5 whitespace-pre-wrap">{m.instructions || '-'}</dd></div>
          </dl>
          <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
            {m.status !== 'active' && m.status !== 'completed' && <button className={btnSecondary} onClick={() => void setStatus('active', 'Mission activated.')}>Activate</button>}
            {m.status === 'active' && <button className={btnPrimary} onClick={() => void setStatus('completed', 'Mission marked as completed.')}>Mark completed</button>}
            {m.status === 'completed' && <button className={btnSecondary} onClick={() => void setStatus('active', 'Mission re-opened.')}>Re-open</button>}
            {m.status !== 'cancelled' && <button className={btnDanger} onClick={() => void cancelMission()}>Cancel mission</button>}
            <Link to="/workspace" className={btnSecondary}>Open in KUROKO workspace</Link>
          </div>
        </Card>
        <Card title="Progress">
          <ProgressBar pct={m.progress_pct} label="Mission progress" />
          <p className="mt-3 text-sm text-slate-600">{m.coverage.tasksCompleted} of {m.coverage.tasksTotal} store tasks completed. {m.coverage.visitedCount} of {m.coverage.targetCount} stores have observations. {m.observation_count} observations in total.</p>
          {m.coverage.notVisited.length > 0 && <p className="mt-2 text-xs text-slate-600">Not yet visited: {m.coverage.notVisited.join(', ')}</p>}
          {m.coverage.extraStores.length > 0 && <p className="mt-2 text-xs text-amber-700">Observed outside the target list: {m.coverage.extraStores.join(', ')}</p>}
        </Card>
      </div>
      <Card title="Store tasks" flush className="mt-4">
        {m.tasks.length === 0 ? <div className="p-5"><Empty icon={ClipboardList}>No store tasks. Add target stores by editing this mission.</Empty></div> : (
          <Table caption="Store tasks" head={['Store', 'Status', 'Observations', 'Completed at']}>
            {m.tasks.map((t) => (
              <tr key={t.id}><td className={td}>{t.store_name}</td><td className={td}><Badge value={t.status} /></td><td className={`${td} tabular-nums`}>{t.observation_count}</td><td className={td}>{t.completed_at ?? '-'}</td></tr>
            ))}
          </Table>
        )}
      </Card>
      <Card title="Worker comments" className="mt-4">
        {!comments.data || comments.data.length === 0 ? <Empty>No comments yet.</Empty> : (
          <ul className="space-y-2 text-sm">{comments.data.map((c) => <li key={c.id} className="rounded-lg bg-slate-50 p-3"><span className="font-medium">{c.author}</span> <span className="text-xs text-slate-500">{c.created_at}</span><p className="mt-0.5">{c.body}</p></li>)}</ul>
        )}
      </Card>
    </div>
  );
}
