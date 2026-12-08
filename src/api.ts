import { useCallback, useEffect, useState } from 'react';
import { createLocalApi } from './local/api.js';
import { openStorage } from './local/storage.js';

export class ApiError extends Error {
  status: number;
  errors?: Record<string, string>;
  constructor(status: number, message: string, errors?: Record<string, string>) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

// Every request is answered inside the browser (see src/local). There is no server and no network call.
let local: ReturnType<typeof createLocalApi> | null = null;

/** Open the browser database and load the demonstration data on the very first visit. */
export async function initLocal(): Promise<void> {
  const storage = await openStorage();
  local = createLocalApi(storage);
  await local.ensureDemo();
  // Ask the browser not to evict our data when disk space is low (the browser may decline; it is only a request).
  try { void navigator.storage?.persist?.(); } catch { /* ignore */ }
}

async function request<T>(method: string, url: string, body?: unknown): Promise<T> {
  if (!local) throw new ApiError(500, 'Storage is not ready.');
  const res = await local.call(method, url, body);
  if (res.status >= 400) {
    const d = res.data as { error?: string; errors?: Record<string, string> };
    throw new ApiError(res.status, d.error || `Request failed (${res.status})`, d.errors);
  }
  return res.data as T;
}

export const api = {
  get: <T,>(url: string) => request<T>('GET', url),
  post: <T,>(url: string, body?: unknown) => request<T>('POST', url, body ?? {}),
  put: <T,>(url: string, body: unknown) => request<T>('PUT', url, body),
  patch: <T,>(url: string, body: unknown) => request<T>('PATCH', url, body),
  del: <T,>(url: string) => request<T>('DELETE', url),
  upload: <T,>(url: string, form: FormData) => request<T>('POST', url, form),
};

/** Build a CSV in the browser and hand it to the user as a file download. */
export async function downloadCsv(url: string): Promise<void> {
  if (!local) return;
  const res = (await local.call('GET', url)) as { status: number; data: unknown; csv?: { filename: string } };
  if (res.status !== 200 || !res.csv) throw new ApiError(res.status, 'Export failed.');
  const blob = new Blob([res.data as string], { type: 'text/csv;charset=utf-8' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = res.csv.filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export const demoControls = {
  reload: () => local!.reloadDemo(),
  remove: () => local!.removeDemo(),
};

export function qs(params: Record<string, string | number | undefined | null>): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : '';
}

export function useFetch<T>(url: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!url) { setData(null); return; }
    let cancelled = false;
    setLoading(true);
    api.get<T>(url)
      .then((d) => { if (!cancelled) { setData(d); setError(null); } })
      .catch((e: Error) => { if (!cancelled) setError(e.message); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [url, tick]);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { data, error, loading, reload };
}
