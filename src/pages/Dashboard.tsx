import { Link } from 'react-router-dom';
import { useState } from 'react';
import { demoControls, useFetch } from '../api';
import { BarBlock, PieBlock } from '../components';
import type { Dashboard as D } from '../types';
import { Badge, Card, Empty, Loading, PageTitle, ProgressBar, Stat, btnDanger, btnSecondary } from '../ui';

export default function Dashboard() {
  const { data, error, loading, reload } = useFetch<D>('/api/dashboard');
  const [note, setNote] = useState<string | null>(null);
  async function demo(action: 'reload' | 'remove') {
    const msg = action === 'reload' ? 'Replace the demonstration missions with a fresh copy? Missions you created yourself are not changed.' : 'Remove all demonstration missions, observations and photos? Missions you created yourself are not changed.';
    if (!confirm(msg)) return;
    try { await demoControls[action](); setNote(action === 'reload' ? 'Demonstration data reloaded.' : 'Demonstration data removed.'); reload(); }
    catch (e) { setNote((e as Error).message); }
  }
  if (!data) return <Loading error={loading ? null : error} />;
  const t = data.totals;
  return (
    <div>
      <PageTitle title="Dashboard" subtitle="Overview of research missions, coverage and recorded observations." />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Research missions" value={t.missions} />
        <Stat label="Active / completed" value={`${t.active} / ${t.completed}`} />
        <Stat label="Stores surveyed" value={t.storesSurveyed} hint="Distinct stores per mission" />
        <Stat label="Products recorded" value={t.productsRecorded} hint={`${t.distinctProducts} distinct products`} />
        <Stat label="Photos stored" value={t.photos} />
        <Stat label="Average mission progress" value={`${t.avgProgressPct}%`} hint="Completed store tasks" />
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <Card title="Missions by status"><BarBlock data={data.missionsByStatus} x="name" y="count" /></Card>
        <Card title="Observations by product category"><PieBlock data={data.observationsByCategory} /></Card>
        <Card title="Observations by date (latest 14 dates with data)"><BarBlock data={data.observationsByDate} x="date" y="count" color="#0891b2" /></Card>
        <Card title="Mission progress">
          {data.missionProgress.length === 0 ? <Empty>No missions yet. <Link className="text-indigo-600 underline" to="/missions/new">Create one</Link>.</Empty> : (
            <ul className="space-y-3">
              {data.missionProgress.map((m) => (
                <li key={m.id}>
                  <div className="mb-1 flex items-center justify-between gap-2 text-sm">
                    <Link to={`/missions/${m.id}`} className="truncate font-medium text-indigo-700 hover:underline">{m.title}</Link>
                    <Badge value={m.status} />
                  </div>
                  <ProgressBar pct={m.progress_pct} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card title="Browser storage and demonstration data" className="mt-4">
        <p className="text-sm text-slate-700">
          This prototype keeps everything in <strong>your own browser</strong> (IndexedDB), including photographs. Nothing is sent to a server, and data is not shared between devices or browsers. Clearing the site data of your browser deletes it.
          Records marked DEMO are fictional demonstration data, not real field research.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button className={btnSecondary} onClick={() => void demo('reload')}>Reload demonstration data</button>
          <button className={btnDanger} onClick={() => void demo('remove')}>Remove demonstration data</button>
          {note && <span role="status" className="text-sm text-slate-600">{note}</span>}
        </div>
      </Card>

      <Card title="Recent research activity" className="mt-4">
        {data.recent.length === 0 ? <Empty>No activity yet.</Empty> : (
          <ul className="divide-y divide-slate-100 text-sm">
            {data.recent.map((r, i) => (
              <li key={i} className="flex flex-wrap items-center gap-2 py-2">
                <span className="w-24 shrink-0 rounded bg-slate-100 px-2 py-0.5 text-center text-xs capitalize text-slate-700">{r.type}</span>
                <Link to={`/missions/${r.mission_id}`} className="min-w-0 flex-1 truncate hover:underline">{r.text}</Link>
                <time className="text-xs text-slate-500">{r.at}</time>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
