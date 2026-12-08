import type { ReactNode } from 'react';
import type { MissionStatus, Stock, TaskStatus } from './types';

export const inputCls = 'w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 disabled:bg-slate-100';
export const btn = 'inline-flex items-center justify-center rounded-md px-3 py-2 text-sm font-medium transition focus:outline-none focus:ring-2 focus:ring-indigo-300 disabled:opacity-50';
export const btnPrimary = `${btn} bg-indigo-600 text-white hover:bg-indigo-700`;
export const btnSecondary = `${btn} border border-slate-300 bg-white text-slate-700 hover:bg-slate-50`;
export const btnDanger = `${btn} border border-red-300 bg-white text-red-700 hover:bg-red-50`;
export const btnSmall = 'px-2 py-1 text-xs';

export function Card({ title, children, actions, className = '' }: { title?: string; children: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <section className={`rounded-lg border border-slate-200 bg-white p-4 shadow-sm ${className}`}>
      {(title || actions) && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          {title && <h2 className="text-base font-semibold text-slate-800">{title}</h2>}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

export function PageTitle({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-600">{subtitle}</p>}
      </div>
      {actions && <div className="flex gap-2">{actions}</div>}
    </div>
  );
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</div>
      <div className="mt-1 text-2xl font-bold text-slate-900">{value}</div>
      {hint && <div className="mt-1 text-xs text-slate-500">{hint}</div>}
    </div>
  );
}

export function Field({ label, error, children, hint }: { label: string; error?: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-slate-700">{label}</span>
      {children}
      {hint && !error && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
      {error && <span role="alert" className="mt-1 block text-xs font-medium text-red-600">{error}</span>}
    </label>
  );
}

const badgeColors: Record<string, string> = {
  draft: 'bg-slate-100 text-slate-700', active: 'bg-blue-100 text-blue-800', completed: 'bg-green-100 text-green-800', cancelled: 'bg-red-100 text-red-800',
  pending: 'bg-slate-100 text-slate-700', in_progress: 'bg-amber-100 text-amber-800',
  in_stock: 'bg-green-100 text-green-800', low_stock: 'bg-amber-100 text-amber-800', out_of_stock: 'bg-red-100 text-red-800',
};
export const labelOf = (s: string) => s.replace(/_/g, ' ');
export function Badge({ value }: { value: MissionStatus | TaskStatus | Stock | string }) {
  return <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium capitalize ${badgeColors[value] || 'bg-slate-100 text-slate-700'}`}>{labelOf(value)}</span>;
}

export function DemoTag() {
  return <span className="ml-2 rounded bg-fuchsia-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-fuchsia-800" title="Fictional demonstration data">Demo</span>;
}

export function ProgressBar({ pct }: { pct: number }) {
  return (
    <div className="flex items-center gap-2" aria-label={`Progress ${pct}%`}>
      <div className="h-2 w-full min-w-16 overflow-hidden rounded-full bg-slate-200">
        <div className="h-full rounded-full bg-indigo-600" style={{ width: `${Math.min(100, pct)}%` }} />
      </div>
      <span className="w-12 text-right text-xs tabular-nums text-slate-600">{pct}%</span>
    </div>
  );
}

export function Loading({ error }: { error?: string | null }) {
  if (error) return <div role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">Could not load data: {error}</div>;
  return <div className="p-4 text-sm text-slate-500">Loading...</div>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-md border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">{children}</div>;
}

export function ErrorBanner({ message, errors }: { message?: string | null; errors?: Record<string, string> }) {
  if (!message && !errors) return null;
  return (
    <div role="alert" className="mb-3 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
      {message}
      {errors && Object.keys(errors).length > 0 && <ul className="mt-1 list-disc pl-5">{Object.values(errors).map((e) => <li key={e}>{e}</li>)}</ul>}
    </div>
  );
}

export const fmtMoney = (n: number | null | undefined, cur: string) =>
  n === null || n === undefined ? '-' : `${cur} ${Number.isInteger(n) ? n.toLocaleString('en-US') : n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const fmtPct = (n: number | null | undefined) => (n === null || n === undefined ? '-' : `${n}%`);

export function Table({ head, children }: { head: string[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-slate-200 text-sm">
        <thead className="bg-slate-50">
          <tr>{head.map((h) => <th key={h} scope="col" className="whitespace-nowrap px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-slate-100">{children}</tbody>
      </table>
    </div>
  );
}
export const td = 'px-3 py-2 align-top';
export const CHART_COLORS = ['#4f46e5', '#0891b2', '#16a34a', '#d97706', '#db2777', '#7c3aed', '#64748b'];
