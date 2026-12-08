import { Link } from 'react-router-dom';
import { BarChart3, Camera, CheckCircle2, ClipboardList, Database, FileText, GitCompare, LayoutDashboard, MessageSquare, Package, Plus, Store, Target, TrendingUp, AlertTriangle, type LucideIcon } from 'lucide-react';
import { demoControls, useFetch } from '../api';
import { BarBlock, PieBlock } from '../components';
import type { Dashboard as D, Mission } from '../types';
import { Badge, Card, Empty, Loading, PageTitle, ProgressBar, Stat, btnDanger, btnPrimary, btnSecondary, confirmDialog, toast } from '../ui';

const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const isOverdue = (deadline: string, status: string) => Boolean(deadline) && status !== 'completed' && status !== 'cancelled' && deadline < todayStr();

function relative(at: string): string {
  const t = new Date(/^\d{4}-\d{2}-\d{2}$/.test(at) ? `${at}T00:00:00` : at.replace(' ', 'T'));
  if (isNaN(t.getTime())) return at;
  const mins = Math.round((Date.now() - t.getTime()) / 60000);
  const days = Math.floor((new Date(`${todayStr()}T00:00:00`).getTime() - new Date(t.getFullYear(), t.getMonth(), t.getDate()).getTime()) / 86400000);
  if (mins >= 0 && mins < 1) return 'Just now';
  if (mins >= 0 && mins < 60) return `${mins} min ago`;
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days > 1 && days < 14) return `${days} days ago`;
  return at.slice(0, 10);
}

const activityIcon: Record<string, LucideIcon> = { observation: ClipboardList, comment: MessageSquare, mission: Target };

export default function Dashboard() {
  const { data, error, loading, reload } = useFetch<D>('/api/dashboard');
  const missions = useFetch<Mission[]>('/api/missions');

  async function demo(action: 'reload' | 'remove') {
    const reloading = action === 'reload';
    const ok = await confirmDialog({
      title: reloading ? 'Reload demonstration data?' : 'Remove demonstration data?',
      message: reloading
        ? 'Replace the demonstration missions with a fresh copy? Missions you created yourself are not changed.'
        : 'Remove all demonstration missions, observations and photos? Missions you created yourself are not changed.',
      confirmLabel: reloading ? 'Reload' : 'Remove',
      danger: !reloading,
    });
    if (!ok) return;
    try {
      await demoControls[action]();
      toast.success(reloading ? 'Demonstration data reloaded.' : 'Demonstration data removed.');
      reload(); missions.reload();
    } catch (e) { toast.error((e as Error).message); }
  }

  if (!data) return <Loading error={loading ? null : error} />;
  const t = data.totals;
  const byId = new Map((missions.data ?? []).map((m) => [m.id, m]));
  const overdueCount = data.missionProgress.filter((m) => isOverdue(m.deadline, m.status)).length;

  return (
    <div>
      <PageTitle icon={LayoutDashboard} title="Dashboard" subtitle="Overview of research missions, coverage and recorded observations."
        actions={<Link to="/missions/new" className={btnPrimary}><Plus size={16} aria-hidden="true" />New mission</Link>} />

      <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-3">
        <Stat icon={Target} tone="indigo" label="Research missions" value={t.missions} hint={overdueCount > 0 ? `${overdueCount} past deadline` : undefined} />
        <Stat icon={CheckCircle2} tone="green" label="Active / completed" value={`${t.active} / ${t.completed}`} />
        <Stat icon={Store} tone="cyan" label="Stores surveyed" value={t.storesSurveyed} hint="Distinct stores per mission" />
        <Stat icon={Package} tone="amber" label="Products recorded" value={t.productsRecorded} hint={`${t.distinctProducts} distinct products`} />
        <Stat icon={Camera} tone="rose" label="Photos stored" value={t.photos} />
        <Stat icon={TrendingUp} tone="slate" label="Average mission progress" value={`${t.avgProgressPct}%`} hint="Completed store tasks" />
      </div>

      <Card title="Quick actions" className="mt-5">
        <div className="grid gap-2 min-[480px]:grid-cols-2 lg:grid-cols-4">
          <Link to="/missions/new" className={btnPrimary}><Plus size={16} aria-hidden="true" />New mission</Link>
          <Link to="/workspace" className={btnSecondary}><ClipboardList size={16} aria-hidden="true" />Open KUROKO workspace</Link>
          <Link to="/comparison" className={btnSecondary}><GitCompare size={16} aria-hidden="true" />View comparison</Link>
          <Link to="/reports" className={btnSecondary}><FileText size={16} aria-hidden="true" />Open reports</Link>
        </div>
      </Card>

      {t.missions === 0 || data.missionProgress.length === 0 ? (
        <div className="mt-5">
          <Empty icon={Target} action={<Link to="/missions/new" className={btnPrimary}><Plus size={16} aria-hidden="true" />Create your first mission</Link>}>
            No research missions yet. Create a mission to start collecting store observations, or reload the demonstration data below.
          </Empty>
        </div>
      ) : (
        <>
          <div className="mt-5 grid gap-4 lg:grid-cols-2">
            <Card title="Missions by status"><BarBlock data={data.missionsByStatus} x="name" y="count" /></Card>
            <Card title="Observations by product category">
              {data.observationsByCategory.length === 0 ? <Empty icon={BarChart3}>No observations recorded yet.</Empty> : <PieBlock data={data.observationsByCategory} />}
            </Card>
            <Card title="Observations by date (latest 14 dates with data)" className="lg:col-span-2">
              {data.observationsByDate.length === 0 ? <Empty icon={BarChart3}>No observations recorded yet.</Empty> : <BarBlock data={data.observationsByDate} x="date" y="count" color="#0891b2" />}
            </Card>
          </div>

          <Card title="Mission progress" subtitle="Deadlines, status and store task coverage" className="mt-4">
            <ul className="divide-y divide-slate-100">
              {data.missionProgress.map((m) => {
                const full = byId.get(m.id);
                const late = isOverdue(m.deadline, m.status);
                return (
                  <li key={m.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                      <Link to={`/missions/${m.id}`} className="min-w-0 truncate font-medium text-indigo-700 hover:underline">{m.title}</Link>
                      <Badge value={m.status} />
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                      <span>Deadline {m.deadline || '-'}</span>
                      {late && <span className="inline-flex items-center gap-1 font-medium text-red-700"><AlertTriangle size={12} aria-hidden="true" />Overdue</span>}
                      {full && <span>Store coverage: {full.tasks_completed} of {full.tasks_total} store tasks completed</span>}
                      {full && <span>{full.observation_count} observations</span>}
                    </div>
                    <div className="mt-2"><ProgressBar pct={m.progress_pct} label={`Progress of ${m.title}`} /></div>
                  </li>
                );
              })}
            </ul>
          </Card>
        </>
      )}

      <Card title="Recent research activity" className="mt-4">
        {data.recent.length === 0 ? (
          <Empty icon={ClipboardList} action={<Link to="/workspace" className={btnSecondary}>Open KUROKO workspace</Link>}>No activity yet. Observations, comments and new missions will appear here.</Empty>
        ) : (
          <ul className="divide-y divide-slate-100 text-sm">
            {data.recent.map((r, i) => {
              const Icon = activityIcon[r.type] ?? ClipboardList;
              return (
                <li key={i} className="flex items-center gap-3 py-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600" aria-hidden="true"><Icon size={16} /></span>
                  <div className="min-w-0 flex-1">
                    <Link to={`/missions/${r.mission_id}`} className="block truncate text-slate-800 hover:underline">{r.text}</Link>
                    <span className="text-xs capitalize text-slate-500">{r.type}</span>
                  </div>
                  <time className="shrink-0 text-xs text-slate-500" dateTime={r.at} title={r.at}>{relative(r.at)}</time>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <Card title="Browser storage and demonstration data" className="mt-4">
        <div className="flex items-start gap-3">
          <Database size={20} className="mt-0.5 hidden shrink-0 text-slate-400 sm:block" aria-hidden="true" />
          <p className="text-sm text-slate-700">
            This prototype keeps everything in <strong>your own browser</strong> (IndexedDB), including photographs. Nothing is sent to a server, and data is not shared between devices or browsers. Clearing the site data of your browser deletes it.
            Records marked DEMO are fictional demonstration data, not real field research.
          </p>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button className={btnSecondary} onClick={() => void demo('reload')}>Reload demonstration data</button>
          <button className={btnDanger} onClick={() => void demo('remove')}>Remove demonstration data</button>
        </div>
      </Card>
    </div>
  );
}
