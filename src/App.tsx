import { useState } from 'react';
import { NavLink, Route, Routes } from 'react-router-dom';
import Dashboard from './pages/Dashboard';
import { MissionDetailPage, MissionFormPage, MissionsPage } from './pages/Missions';
import Workspace from './pages/Workspace';
import ObservationsPage from './pages/Observations';
import Comparison from './pages/Comparison';
import Evidence from './pages/Evidence';
import { ReportView, ReportsPage } from './pages/Reports';

const NAV = [
  { to: '/', label: 'Dashboard', end: true },
  { to: '/missions', label: 'Research Missions' },
  { to: '/workspace', label: 'KUROKO Workspace' },
  { to: '/observations', label: 'Store Observations' },
  { to: '/comparison', label: 'Market Comparison' },
  { to: '/evidence', label: 'Evidence' },
  { to: '/reports', label: 'Reports' },
];

export default function App() {
  const [open, setOpen] = useState(false);
  return (
    <div className="min-h-screen md:flex">
      <header className="no-print flex items-center justify-between bg-indigo-900 px-4 py-3 text-white md:hidden">
        <span className="font-semibold">GENCHI Market Intelligence</span>
        <button className="rounded border border-white/40 px-2 py-1 text-sm" aria-expanded={open} aria-label="Toggle navigation" onClick={() => setOpen((o) => !o)}>Menu</button>
      </header>
      <nav aria-label="Main" className={`no-print bg-indigo-900 text-indigo-100 md:block md:w-60 md:shrink-0 ${open ? 'block' : 'hidden'}`}>
        <div className="hidden px-5 py-5 md:block">
          <div className="text-lg font-bold text-white">GENCHI</div>
          <div className="text-sm text-indigo-200">Market Intelligence</div>
        </div>
        <ul className="space-y-1 px-3 pb-4">
          {NAV.map((n) => (
            <li key={n.to}>
              <NavLink to={n.to} end={n.end} onClick={() => setOpen(false)}
                className={({ isActive }) => `block rounded-md px-3 py-2 text-sm font-medium ${isActive ? 'bg-white/15 text-white' : 'hover:bg-white/10'}`}>
                {n.label}
              </NavLink>
            </li>
          ))}
        </ul>
        <p className="hidden px-5 pb-5 text-xs text-indigo-300 md:block">Prototype. Sample records are fictional demonstration data. Your data is saved in this browser only.</p>
      </nav>
      <main className="min-w-0 flex-1 p-4 md:p-8">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/missions" element={<MissionsPage />} />
          <Route path="/missions/new" element={<MissionFormPage />} />
          <Route path="/missions/:id" element={<MissionDetailPage />} />
          <Route path="/missions/:id/edit" element={<MissionFormPage />} />
          <Route path="/workspace" element={<Workspace />} />
          <Route path="/observations" element={<ObservationsPage />} />
          <Route path="/comparison" element={<Comparison />} />
          <Route path="/evidence" element={<Evidence />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/reports/:id" element={<ReportView />} />
          <Route path="*" element={<p className="text-slate-600">Page not found.</p>} />
        </Routes>
      </main>
    </div>
  );
}
