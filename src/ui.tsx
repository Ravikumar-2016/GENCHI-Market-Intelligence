import { cloneElement, isValidElement, useEffect, useState, type ReactElement, type ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Info, Loader2, X, type LucideIcon } from 'lucide-react';
import type { MissionStatus, Stock, TaskStatus } from './types';

/* ---------- Design tokens (one place, used by every page) ---------- */
export const inputCls = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 aria-[invalid=true]:border-red-500 aria-[invalid=true]:bg-red-50 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 disabled:bg-slate-100 disabled:text-slate-500';
export const btn = 'inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50';
export const btnPrimary = `${btn} bg-indigo-600 text-white shadow-sm hover:bg-indigo-700`;
export const btnSecondary = `${btn} border border-slate-300 bg-white text-slate-700 shadow-sm hover:bg-slate-50`;
export const btnDanger = `${btn} border border-red-300 bg-white text-red-700 hover:bg-red-50`;
export const btnGhost = `${btn} text-slate-600 hover:bg-slate-100`;
export const btnSmall = '!px-2.5 !py-1.5 text-xs';
export const CHART_COLORS = ['#4f46e5', '#0891b2', '#16a34a', '#d97706', '#db2777', '#7c3aed', '#64748b'];
export const td = 'px-3 py-2.5 align-top';

/* ---------- Layout building blocks ---------- */
export function Card({ title, subtitle, children, actions, className = '', flush = false }: {
  title?: string; subtitle?: string; children: ReactNode; actions?: ReactNode; className?: string; flush?: boolean;
}) {
  return (
    <section className={`min-w-0 rounded-xl border border-slate-200 bg-white shadow-sm ${className}`}>
      {(title || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
          <div>
            {title && <h2 className="text-sm font-semibold text-slate-900">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
          </div>
          {actions}
        </div>
      )}
      <div className={flush ? '' : 'p-5'}>{children}</div>
    </section>
  );
}

export function PageTitle({ title, subtitle, actions, icon: Icon }: { title: string; subtitle?: string; actions?: ReactNode; icon?: LucideIcon }) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
      <div className="flex items-start gap-3">
        {Icon && <span className="mt-0.5 hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 sm:flex" aria-hidden="true"><Icon size={20} /></span>}
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>
          {subtitle && <p className="mt-1 max-w-3xl text-sm text-slate-600">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

const toneCls: Record<string, string> = {
  indigo: 'bg-indigo-50 text-indigo-600', cyan: 'bg-cyan-50 text-cyan-600', green: 'bg-emerald-50 text-emerald-600',
  amber: 'bg-amber-50 text-amber-600', rose: 'bg-rose-50 text-rose-600', slate: 'bg-slate-100 text-slate-600',
};
export function Stat({ label, value, hint, icon: Icon, tone = 'indigo' }: { label: string; value: ReactNode; hint?: string; icon?: LucideIcon; tone?: keyof typeof toneCls }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      {Icon && <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${toneCls[tone]}`} aria-hidden="true"><Icon size={20} /></span>}
      <div className="min-w-0">
        <div className="text-xs font-medium text-slate-500">{label}</div>
        <div className="mt-0.5 text-2xl font-semibold tabular-nums text-slate-900">{value}</div>
        {hint && <div className="mt-0.5 text-xs text-slate-500">{hint}</div>}
      </div>
    </div>
  );
}

export function Field({ label, error, children, hint, required }: { label: string; error?: string; children: ReactNode; hint?: string; required?: boolean }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-slate-700">{label}{required && <span className="text-red-500" aria-hidden="true"> *</span>}</span>
      {error && isValidElement(children) ? cloneElement(children as ReactElement<Record<string, unknown>>, { 'aria-invalid': true }) : children}
      {hint && !error && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
      {error && <span role="alert" className="mt-1 block text-xs font-medium text-red-600">{error}</span>}
    </label>
  );
}

/* ---------- Status badges ---------- */
const badgeColors: Record<string, string> = {
  draft: 'bg-slate-100 text-slate-700 ring-slate-200', active: 'bg-blue-50 text-blue-700 ring-blue-200', completed: 'bg-emerald-50 text-emerald-700 ring-emerald-200', cancelled: 'bg-rose-50 text-rose-700 ring-rose-200',
  pending: 'bg-slate-100 text-slate-700 ring-slate-200', in_progress: 'bg-amber-50 text-amber-700 ring-amber-200',
  in_stock: 'bg-emerald-50 text-emerald-700 ring-emerald-200', low_stock: 'bg-amber-50 text-amber-700 ring-amber-200', out_of_stock: 'bg-rose-50 text-rose-700 ring-rose-200',
};
const dotColors: Record<string, string> = {
  draft: 'bg-slate-400', active: 'bg-blue-500', completed: 'bg-emerald-500', cancelled: 'bg-rose-500', pending: 'bg-slate-400', in_progress: 'bg-amber-500',
  in_stock: 'bg-emerald-500', low_stock: 'bg-amber-500', out_of_stock: 'bg-rose-500',
};
export const labelOf = (s: string) => s.replace(/_/g, ' ');
export function Badge({ value }: { value: MissionStatus | TaskStatus | Stock | string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium capitalize ring-1 ring-inset ${badgeColors[value] || 'bg-slate-100 text-slate-700 ring-slate-200'}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${dotColors[value] || 'bg-slate-400'}`} aria-hidden="true" />{labelOf(value)}
    </span>
  );
}

export function DemoTag() {
  return <span className="ml-2 rounded bg-fuchsia-100 px-1.5 py-0.5 align-middle text-[10px] font-semibold uppercase tracking-wide text-fuchsia-800" title="Fictional demonstration data">Demo</span>;
}

export function ProgressBar({ pct, label }: { pct: number; label?: string }) {
  const clamped = Math.max(0, Math.min(100, pct));
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 w-full min-w-16 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={clamped} aria-valuemin={0} aria-valuemax={100} aria-label={label ?? `Progress ${clamped}%`}>
        <div className={`h-full rounded-full ${clamped >= 100 ? 'bg-emerald-500' : 'bg-indigo-600'}`} style={{ width: `${clamped}%` }} />
      </div>
      <span className="w-12 text-right text-xs tabular-nums text-slate-600">{pct}%</span>
    </div>
  );
}

/* ---------- States ---------- */
export function Loading({ error }: { error?: string | null }) {
  if (error) return <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"><AlertTriangle size={16} className="mt-0.5 shrink-0" />Could not load data: {error}</div>;
  return <div role="status" className="flex items-center gap-2 p-6 text-sm text-slate-500"><Loader2 size={16} className="animate-spin" />Loading...</div>;
}

export function Empty({ children, icon: Icon, action }: { children: ReactNode; icon?: LucideIcon; action?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/60 px-6 py-8 text-center text-sm text-slate-600">
      {Icon && <Icon size={28} className="mx-auto mb-2 text-slate-400" aria-hidden="true" />}
      <div>{children}</div>
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

export function ErrorBanner({ message, errors }: { message?: string | null; errors?: Record<string, string> }) {
  if (!message && !errors) return null;
  return (
    <div role="alert" className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
      <AlertTriangle size={16} className="mt-0.5 shrink-0" />
      <div>
        {message}
        {errors && Object.keys(errors).length > 0 && <ul className="mt-1 list-disc pl-5">{Object.values(errors).map((e) => <li key={e}>{e}</li>)}</ul>}
      </div>
    </div>
  );
}

export const fmtMoney = (n: number | null | undefined, cur: string) =>
  n === null || n === undefined ? '-' : `${cur} ${Number.isInteger(n) ? n.toLocaleString('en-US') : n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const fmtPct = (n: number | null | undefined) => (n === null || n === undefined ? '-' : `${n}%`);

export function Table({ head, children, caption }: { head: string[]; children: ReactNode; caption?: string }) {
  return (
    <div className="overflow-x-auto">
      <table className="min-w-full text-sm">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead className="bg-slate-50">
          <tr>{head.map((h) => <th key={h} scope="col" className="whitespace-nowrap px-3 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-slate-100">{children}</tbody>
      </table>
    </div>
  );
}

/* ---------- Toasts (success / error messages) ---------- */
type ToastItem = { id: number; kind: 'success' | 'error' | 'info'; text: string };
let toastId = 0;
const toastListeners = new Set<(t: ToastItem) => void>();
const push = (kind: ToastItem['kind'], text: string) => { const t = { id: ++toastId, kind, text }; toastListeners.forEach((l) => l(t)); };
export const toast = { success: (t: string) => push('success', t), error: (t: string) => push('error', t), info: (t: string) => push('info', t) };

export function ToastHost() {
  const [items, setItems] = useState<ToastItem[]>([]);
  useEffect(() => {
    const l = (t: ToastItem) => {
      setItems((x) => [...x.slice(-3), t]);
      setTimeout(() => setItems((x) => x.filter((i) => i.id !== t.id)), t.kind === 'error' ? 8000 : 4500);
    };
    toastListeners.add(l);
    return () => { toastListeners.delete(l); };
  }, []);
  return (
    <div className="no-print pointer-events-none fixed right-4 top-20 z-50 flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2 lg:top-4" role="status" aria-live="polite">
      {items.map((t) => {
        const Icon = t.kind === 'success' ? CheckCircle2 : t.kind === 'error' ? AlertTriangle : Info;
        const tone = t.kind === 'success' ? 'border-emerald-200 text-emerald-900' : t.kind === 'error' ? 'border-red-200 text-red-900' : 'border-slate-200 text-slate-900';
        const ic = t.kind === 'success' ? 'text-emerald-600' : t.kind === 'error' ? 'text-red-600' : 'text-indigo-600';
        return (
          <div key={t.id} className={`pointer-events-auto flex items-start gap-2 rounded-lg border bg-white p-3 text-sm shadow-lg ${tone}`}>
            <Icon size={18} className={`mt-0.5 shrink-0 ${ic}`} aria-hidden="true" />
            <span className="flex-1">{t.text}</span>
            <button className="text-slate-400 hover:text-slate-700" aria-label="Dismiss message" onClick={() => setItems((x) => x.filter((i) => i.id !== t.id))}><X size={16} /></button>
          </div>
        );
      })}
    </div>
  );
}

/* ---------- Confirmation dialog (replaces the browser's confirm box) ---------- */
type ConfirmReq = { title: string; message: string; confirmLabel: string; danger: boolean; resolve: (ok: boolean) => void };
let confirmListener: ((r: ConfirmReq) => void) | null = null;
export function confirmDialog(opts: { title: string; message: string; confirmLabel?: string; danger?: boolean }): Promise<boolean> {
  return new Promise((resolve) => {
    if (!confirmListener) { resolve(window.confirm(opts.message)); return; }
    confirmListener({ title: opts.title, message: opts.message, confirmLabel: opts.confirmLabel ?? 'Confirm', danger: opts.danger ?? true, resolve });
  });
}

export function ConfirmHost() {
  const [req, setReq] = useState<ConfirmReq | null>(null);
  useEffect(() => { confirmListener = setReq; return () => { confirmListener = null; }; }, []);
  useEffect(() => {
    if (!req) return;
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') { req.resolve(false); setReq(null); } };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [req]);
  if (!req) return null;
  const done = (ok: boolean) => { req.resolve(ok); setReq(null); };
  return (
    <div className="no-print fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 p-4">
      <div role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-msg" className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl">
        <h2 id="confirm-title" className="text-base font-semibold text-slate-900">{req.title}</h2>
        <p id="confirm-msg" className="mt-2 text-sm text-slate-600">{req.message}</p>
        <div className="mt-5 flex justify-end gap-2">
          <button className={btnSecondary} onClick={() => done(false)} autoFocus>Cancel</button>
          <button data-testid="confirm-yes" className={req.danger ? `${btn} bg-red-600 text-white hover:bg-red-700` : btnPrimary} onClick={() => done(true)}>{req.confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}

/** Warn before the tab is closed or reloaded while a form has unsaved input. */
export function useUnsavedWarning(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);
}
