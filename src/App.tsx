import { useEffect, useState } from 'react';
import { NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { BarChart3, ClipboardList, FileText, HardHat, Image as ImageIcon, Info, LayoutDashboard, Menu, Package, X } from 'lucide-react';
import Dashboard from './pages/Dashboard';
import { MissionDetailPage, MissionFormPage, MissionsPage } from './pages/Missions';
import Workspace from './pages/Workspace';
import ObservationsPage from './pages/Observations';
import Comparison from './pages/Comparison';
import Evidence from './pages/Evidence';
import { ReportView, ReportsPage } from './pages/Reports';
import About from './pages/About';
import { OfficialLinks } from './links';
import { ConfirmHost, ToastHost } from './ui';

const NAV = [
  { to: '/', label: 'Dashboard', end: true, icon: LayoutDashboard },
  { to: '/missions', label: 'Research Missions', icon: ClipboardList },
  { to: '/workspace', label: 'KUROKO Workspace', icon: HardHat },
  { to: '/observations', label: 'Store Observations', icon: Package },
  { to: '/comparison', label: 'Market Comparison', icon: BarChart3 },
  { to: '/evidence', label: 'Evidence', icon: ImageIcon },
  { to: '/reports', label: 'Reports', icon: FileText },
  { to: '/about', label: 'About', icon: Info },
];

function Brand() {
  return (
    <div className="flex items-center gap-2.5">
      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-500 text-sm font-bold text-white" aria-hidden="true">G</span>
      <span className="leading-tight">
        <span className="block text-sm font-semibold text-white">GENCHI</span>
        <span className="block text-xs text-slate-400">Market Intelligence</span>
      </span>
    </div>
  );
}

export default function App() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => { setOpen(false); window.scrollTo(0, 0); }, [pathname]);
  return (
    <div className="min-h-screen md:flex">
      <a href="#main" className="skip-link no-print">Skip to main content</a>
      <header className="no-print sticky top-0 z-30 flex items-center justify-between bg-slate-900 px-4 py-3 md:hidden">
        <Brand />
        <button className="rounded-lg border border-slate-600 p-2 text-slate-100" aria-expanded={open} aria-controls="main-nav" aria-label="Toggle navigation" onClick={() => setOpen((o) => !o)}>
          {open ? <X size={18} /> : <Menu size={18} />}<span className="sr-only">Menu</span>
        </button>
      </header>
      <nav id="main-nav" aria-label="Main" className={`no-print bg-slate-900 text-slate-300 md:sticky md:top-0 md:block md:h-screen md:w-64 md:shrink-0 md:overflow-y-auto ${open ? 'block' : 'hidden'}`}>
        <div className="hidden px-5 py-5 md:block"><Brand /></div>
        <ul className="space-y-0.5 px-3 pb-4 pt-1">
          {NAV.map((n) => (
            <li key={n.to}>
              <NavLink to={n.to} end={n.end}
                className={({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${isActive ? 'bg-indigo-500/20 text-white ring-1 ring-inset ring-indigo-400/30' : 'hover:bg-slate-800 hover:text-white'}`}>
                <n.icon size={18} aria-hidden="true" />{n.label}
              </NavLink>
            </li>
          ))}
        </ul>
        <div className="mx-3 mb-5 hidden rounded-lg border border-slate-700 bg-slate-800/60 p-3 text-xs leading-relaxed text-slate-400 md:block">
          Prototype with fictional demonstration data. Your data is saved in this browser only and is not shared with other devices.
        </div>
      </nav>
      <main id="main" className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
        <div className="mx-auto max-w-7xl">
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
            <Route path="/about" element={<About />} />
            <Route path="*" element={<p className="text-slate-600">Page not found.</p>} />
          </Routes>
          <footer className="no-print mt-10 border-t border-slate-200 pt-5 text-xs text-slate-500">
            <p className="mb-3">GENCHI Market Intelligence is an independent internship prototype, not an official toraru product. Demonstration data is fictional.</p>
            <OfficialLinks />
          </footer>
        </div>
      </main>
      <ToastHost />
      <ConfirmHost />
    </div>
  );
}
