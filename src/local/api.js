// A small in-browser "API". The pages call it with the same paths and methods a server would use,
// but every request is answered from the browser's own storage (see storage.js).
// All business rules (validation, task and mission completion rules, filters) are enforced here.
import { validateMission, validateObservation, parseStores, MISSION_STATUSES, TASK_STATUSES, STOCK_LEVELS } from '../lib/validate.js';
import { computeAnalytics, computeCoverage } from '../lib/analytics.js';
import { buildReport } from '../lib/report.js';
import { toCsv } from '../lib/csv.js';
import { buildDemoData } from './seed.js';

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
export const MAX_PHOTOS = 5;
const MIME_OK = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

export class HttpError extends Error {
  constructor(status, message, errors) { super(message); this.status = status; this.errors = errors; }
}

/** Check the first bytes of a file against an image type (the file name is never trusted). */
export function sniffImage(b) {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.length >= 8 && [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((v, i) => b[i] === v)) return 'image/png';
  const ascii = (from, to) => String.fromCharCode(...b.slice(from, to));
  if (b.length >= 6 && ascii(0, 4) === 'GIF8') return 'image/gif';
  if (b.length >= 12 && ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'image/webp';
  return null;
}

const now = () => new Date().toISOString().slice(0, 19).replace('T', ' ');
const lc = (s) => String(s ?? '').toLowerCase();
const has = (hay, needle) => lc(hay).includes(lc(needle));
const byIdDesc = (a, b) => b.id - a.id;

export function createLocalApi(storage) {
  const S = storage.state;
  const urlCache = new Map();

  const urlFor = async (p) => {
    if (urlCache.has(p.id)) return urlCache.get(p.id);
    const blob = await storage.getBlob(p.id);
    if (!blob) return '';
    const u = URL.createObjectURL(blob);
    urlCache.set(p.id, u);
    return u;
  };
  const dropUrls = (ids) => { for (const id of ids) { const u = urlCache.get(id); if (u) URL.revokeObjectURL(u); urlCache.delete(id); } };
  const withUrl = async (p) => ({ ...p, url: await urlFor(p) });

  const idOf = (s) => {
    const n = Number(s);
    if (!Number.isInteger(n) || n < 1) throw new HttpError(404, 'Not found.');
    return n;
  };
  const getMission = (id) => S.missions.find((m) => m.id === id) || (() => { throw new HttpError(404, 'Mission not found.'); })();
  const getObs = (id) => S.observations.find((o) => o.id === id) || (() => { throw new HttpError(404, 'Observation not found.'); })();
  const taskFor = (mid, store) => S.tasks.find((t) => t.mission_id === mid && lc(t.store_name) === lc(store));
  const obsForStore = (mid, store) => S.observations.filter((o) => o.mission_id === mid && lc(o.store_name) === lc(store));

  const missionRow = (m) => {
    const tasks = S.tasks.filter((t) => t.mission_id === m.id);
    const done = tasks.filter((t) => t.status === 'completed').length;
    return {
      ...m, tasks_total: tasks.length, tasks_completed: done,
      observation_count: S.observations.filter((o) => o.mission_id === m.id).length,
      progress_pct: tasks.length ? Math.round((done / tasks.length) * 1000) / 10 : 0,
    };
  };
  const obsRow = (o) => ({
    ...o, mission_title: getMission(o.mission_id).title,
    photo_count: S.photos.filter((p) => p.observation_id === o.id).length,
  });

  function syncTasks(mid, stores) {
    const wanted = new Set(stores.map(lc));
    const have = new Set(S.tasks.filter((t) => t.mission_id === mid).map((t) => lc(t.store_name)));
    for (const s of stores) {
      if (!have.has(lc(s))) S.tasks.push({ id: storage.nextId('tasks'), mission_id: mid, store_name: s, status: 'pending', completed_at: null });
    }
    S.tasks = S.tasks.filter((t) => t.mission_id !== mid || wanted.has(lc(t.store_name)) || obsForStore(mid, t.store_name).length > 0);
  }
  function linkTask(obs) {
    const t = taskFor(obs.mission_id, obs.store_name);
    obs.task_id = t ? t.id : null;
    if (t && t.status === 'pending') t.status = 'in_progress';
  }
  function assertCanComplete(mid) {
    const open = S.tasks.filter((t) => t.mission_id === mid && t.status !== 'completed').length;
    if (open > 0) throw new HttpError(409, `Cannot mark the mission completed: ${open} store task(s) are not completed yet.`);
  }
  const findDuplicate = (v, ignoreId) => S.observations.some((o) => o.id !== ignoreId && o.mission_id === v.mission_id
    && lc(o.store_name) === lc(v.store_name) && lc(o.product_name) === lc(v.product_name) && lc(o.brand) === lc(v.brand)
    && (o.pack_size ?? null) === (v.pack_size ?? null) && o.observed_on === v.observed_on);
  function removeObservations(pred) {
    const obsIds = new Set(S.observations.filter(pred).map((o) => o.id));
    const photoIds = S.photos.filter((p) => obsIds.has(p.observation_id)).map((p) => p.id);
    S.photos = S.photos.filter((p) => !obsIds.has(p.observation_id));
    S.comments.forEach((c) => { if (obsIds.has(c.observation_id)) c.observation_id = null; });
    S.observations = S.observations.filter((o) => !obsIds.has(o.id));
    return photoIds;
  }

  function filteredObservations(q = {}) {
    let rows = S.observations;
    if (q.mission_id) rows = rows.filter((o) => o.mission_id === (Number(q.mission_id) || 0));
    for (const [col, key] of [['store_name', 'store'], ['brand', 'brand'], ['category', 'category']]) {
      if (q[key]) rows = rows.filter((o) => lc(o[col]) === lc(q[key]));
    }
    if (q.stock) rows = rows.filter((o) => o.stock === q.stock);
    if (q.from) rows = rows.filter((o) => o.observed_on >= q.from);
    if (q.to) rows = rows.filter((o) => o.observed_on <= q.to);
    if (q.has_photo === '1') rows = rows.filter((o) => S.photos.some((p) => p.observation_id === o.id));
    if (q.has_photo === '0') rows = rows.filter((o) => !S.photos.some((p) => p.observation_id === o.id));
    if (q.q) rows = rows.filter((o) => [o.product_name, o.brand, o.store_name, o.notes, o.promotion].some((f) => has(f, q.q)));
    return rows.map(obsRow).sort((a, b) => (a.observed_on < b.observed_on ? 1 : a.observed_on > b.observed_on ? -1 : b.id - a.id));
  }

  const reportInput = (id) => {
    const mission = getMission(id);
    const obs = S.observations.filter((o) => o.mission_id === id);
    const ids = new Set(obs.map((o) => o.id));
    return {
      mission,
      tasks: S.tasks.filter((t) => t.mission_id === id).sort((a, b) => a.id - b.id),
      observations: obs.map((o) => ({ ...o, photo_count: S.photos.filter((p) => p.observation_id === o.id).length }))
        .sort((a, b) => (a.observed_on < b.observed_on ? -1 : a.observed_on > b.observed_on ? 1 : a.id - b.id)),
      photos: S.photos.filter((p) => ids.has(p.observation_id)).sort((a, b) => a.id - b.id),
      comments: S.comments.filter((c) => c.mission_id === id).sort((a, b) => a.id - b.id),
    };
  };

  const saved = async (tables, fn) => {
    try { const out = fn(); await storage.save(tables); return out; }
    catch (e) {
      if (!(e instanceof HttpError)) { await storage.reload().catch(() => undefined); throw new HttpError(500, 'Could not save to the browser storage (it may be full or blocked).'); }
      await storage.reload().catch(() => undefined);
      throw e;
    }
  };

  const csv = (filename, text) => ({ status: 200, data: text, csv: { filename } });

  async function savePhotos(obsId, files, caption) {
    const rows = [];
    const blobs = [];
    for (const f of files) {
      const id = storage.nextId('photos');
      const data = await f.arrayBuffer();
      rows.push({ id, observation_id: obsId, filename: `photo-${id}`, original_name: String(f.name || 'photo').slice(0, 200), mime: f.type, size: f.size, caption, created_at: now() });
      blobs.push({ id, mime: f.type, data });
    }
    for (const b of blobs) await storage.putBlob(b.id, b.mime, b.data);
    S.photos.push(...rows);
    await storage.save(['photos']);
    return rows;
  }

  async function handle(method, path, query, body) {
    const seg = path.replace(/^\/api\/?/, '').split('/').filter(Boolean);
    const [root, a, b2] = seg;
    const ok = (data, status = 200) => ({ status, data });

    // ---------- Dashboard ----------
    if (method === 'GET' && root === 'dashboard') {
      const missions = S.missions.map(missionRow);
      const byStatus = Object.fromEntries(MISSION_STATUSES.map((s) => [s, 0]));
      for (const m of S.missions) byStatus[m.status] += 1;
      const count = (arr, key) => { const m = new Map(); for (const x of arr) m.set(x[key], (m.get(x[key]) || 0) + 1); return m; };
      const recent = [
        ...S.observations.map((o) => ({ type: 'observation', at: o.created_at, mission_id: o.mission_id, text: `${o.product_name} at ${o.store_name}` })),
        ...S.comments.map((c) => ({ type: 'comment', at: c.created_at, mission_id: c.mission_id, text: `${c.author}: ${c.body.slice(0, 80)}` })),
        ...S.missions.map((m) => ({ type: 'mission', at: m.updated_at, mission_id: m.id, text: `Mission "${m.title}" (${m.status})` })),
      ].sort((x, y) => (x.at < y.at ? 1 : x.at > y.at ? -1 : 0)).slice(0, 10);
      const avg = missions.length ? Math.round((missions.reduce((s, m) => s + m.progress_pct, 0) / missions.length) * 10) / 10 : 0;
      return ok({
        totals: {
          missions: S.missions.length, active: byStatus.active, completed: byStatus.completed,
          storesSurveyed: new Set(S.observations.map((o) => `${o.mission_id}|${lc(o.store_name)}`)).size,
          productsRecorded: S.observations.length,
          distinctProducts: new Set(S.observations.map((o) => `${lc(o.product_name)}|${lc(o.brand)}`)).size,
          photos: S.photos.length, avgProgressPct: avg,
        },
        missionsByStatus: MISSION_STATUSES.map((s) => ({ name: s, count: byStatus[s] })),
        observationsByCategory: [...count(S.observations, 'category')].map(([name, c]) => ({ name, count: c })).sort((x, y) => y.count - x.count),
        observationsByDate: [...count(S.observations, 'observed_on')].map(([date, c]) => ({ date, count: c })).sort((x, y) => (x.date < y.date ? 1 : -1)).slice(0, 14).reverse(),
        missionProgress: missions.map((m) => ({ id: m.id, title: m.title, status: m.status, progress_pct: m.progress_pct, deadline: m.deadline })),
        recent,
      });
    }

    // ---------- Missions ----------
    if (root === 'missions' && !a) {
      if (method === 'GET') {
        let rows = S.missions;
        if (query.status) rows = rows.filter((m) => m.status === query.status);
        if (query.q) rows = rows.filter((m) => [m.title, m.company, m.city, m.category].some((f) => has(f, query.q)));
        return ok([...rows].sort(byIdDesc).map(missionRow));
      }
      if (method === 'POST') {
        const { errors, value } = validateMission(body || {});
        if (Object.keys(errors).length) throw new HttpError(422, 'Validation failed.', errors);
        if (value.status === 'completed') throw new HttpError(422, 'Validation failed.', { status: 'A new mission cannot start as completed.' });
        if (S.missions.some((m) => lc(m.title) === lc(value.title) && lc(m.company) === lc(value.company))) {
          throw new HttpError(422, 'Validation failed.', { title: 'A mission with this title and company already exists. Choose a different title or open the existing mission.' });
        }
        return ok(await saved(['missions', 'tasks'], () => {
          const t = now();
          const { stores, ...rest } = value;
          const m = { id: storage.nextId('missions'), ...rest, target_stores: stores.join('\n'), is_demo: 0, created_at: t, updated_at: t };
          S.missions.push(m);
          syncTasks(m.id, stores);
          return missionRow(m);
        }), 201);
      }
    }
    if (root === 'missions' && a && !b2) {
      const id = idOf(a);
      if (method === 'GET') {
        const m = getMission(id);
        const tasks = S.tasks.filter((t) => t.mission_id === id).sort((x, y) => x.id - y.id)
          .map((t) => ({ ...t, observation_count: S.observations.filter((o) => o.task_id === t.id).length }));
        const obs = S.observations.filter((o) => o.mission_id === id);
        return ok({ ...missionRow(m), tasks, coverage: computeCoverage(parseStores(m.target_stores), tasks, obs) });
      }
      if (method === 'PUT') {
        const cur = getMission(id);
        const { errors, value } = validateMission(body || {});
        if (Object.keys(errors).length) throw new HttpError(422, 'Validation failed.', errors);
        if (S.missions.some((m) => m.id !== id && lc(m.title) === lc(value.title) && lc(m.company) === lc(value.company))) {
          throw new HttpError(422, 'Validation failed.', { title: 'Another mission with this title and company already exists.' });
        }
        return ok(await saved(['missions', 'tasks', 'observations'], () => {
          if (value.status === 'completed' && cur.status !== 'completed') { syncTasks(id, value.stores); assertCanComplete(id); }
          const { stores, ...rest } = value;
          Object.assign(cur, rest, { target_stores: stores.join('\n'), updated_at: now() });
          syncTasks(id, stores);
          for (const o of S.observations.filter((x) => x.mission_id === id)) { const t = taskFor(id, o.store_name); o.task_id = t ? t.id : null; }
          return missionRow(cur);
        }));
      }
      if (method === 'DELETE') {
        getMission(id);
        let photoIds = [];
        await saved(['missions', 'tasks', 'observations', 'photos', 'comments'], () => {
          photoIds = removeObservations((o) => o.mission_id === id);
          S.tasks = S.tasks.filter((t) => t.mission_id !== id);
          S.comments = S.comments.filter((c) => c.mission_id !== id);
          S.missions = S.missions.filter((m) => m.id !== id);
        });
        await storage.deleteBlobs(photoIds); dropUrls(photoIds);
        return ok({ deleted: id });
      }
    }
    if (root === 'missions' && a && b2 === 'status' && method === 'PATCH') {
      const id = idOf(a);
      const m = getMission(id);
      const status = String(body?.status || '');
      if (!MISSION_STATUSES.includes(status)) throw new HttpError(422, 'Validation failed.', { status: `Status must be one of: ${MISSION_STATUSES.join(', ')}.` });
      if (status === 'completed') assertCanComplete(id);
      return ok(await saved(['missions'], () => { m.status = status; m.updated_at = now(); return missionRow(m); }));
    }
    if (root === 'missions' && a && b2 === 'comments') {
      const id = idOf(a); getMission(id);
      if (method === 'GET') return ok(S.comments.filter((c) => c.mission_id === id).sort(byIdDesc));
      if (method === 'POST') {
        const text = String(body?.body ?? '').trim();
        const author = String(body?.author ?? '').trim() || 'KUROKO';
        const errors = {};
        if (!text) errors.body = 'Comment text is required.';
        else if (text.length > 1000) errors.body = 'Comment must be at most 1000 characters.';
        if (author.length > 60) errors.author = 'Name must be at most 60 characters.';
        let obsId = null;
        if (body?.observation_id) {
          obsId = Number(body.observation_id);
          const o = S.observations.find((x) => x.id === obsId);
          if (!o || o.mission_id !== id) errors.observation_id = 'Observation does not belong to this mission.';
        }
        if (Object.keys(errors).length) throw new HttpError(422, 'Validation failed.', errors);
        return ok(await saved(['comments'], () => {
          const c = { id: storage.nextId('comments'), mission_id: id, observation_id: obsId, author, body: text, created_at: now() };
          S.comments.push(c); return c;
        }), 201);
      }
    }

    // ---------- Tasks / comments ----------
    if (root === 'tasks' && a && method === 'PATCH') {
      const t = S.tasks.find((x) => x.id === idOf(a));
      if (!t) throw new HttpError(404, 'Task not found.');
      const status = String(body?.status || '');
      if (!TASK_STATUSES.includes(status)) throw new HttpError(422, 'Validation failed.', { status: `Status must be one of: ${TASK_STATUSES.join(', ')}.` });
      if (status === 'completed' && obsForStore(t.mission_id, t.store_name).length === 0) {
        throw new HttpError(409, 'Record at least one observation for this store before marking its task completed.');
      }
      return ok(await saved(['tasks'], () => { t.status = status; t.completed_at = status === 'completed' ? now() : null; return { ...t }; }));
    }
    if (root === 'comments' && a && method === 'DELETE') {
      const id = idOf(a);
      if (!S.comments.some((c) => c.id === id)) throw new HttpError(404, 'Comment not found.');
      await saved(['comments'], () => { S.comments = S.comments.filter((c) => c.id !== id); });
      return ok({ deleted: id });
    }

    // ---------- Observations ----------
    if (root === 'observations' && !a) {
      if (method === 'GET') return ok(filteredObservations(query));
      if (method === 'POST') {
        const { errors, value } = validateObservation(body || {});
        if (Object.keys(errors).length) throw new HttpError(422, 'Validation failed.', errors);
        const m = S.missions.find((x) => x.id === value.mission_id);
        if (!m) throw new HttpError(422, 'Validation failed.', { mission_id: 'Mission does not exist.' });
        if (m.status === 'completed' || m.status === 'cancelled') throw new HttpError(409, `Observations cannot be added to a ${m.status} mission.`);
        if (!body.allow_duplicate && findDuplicate(value)) {
          throw new HttpError(409, 'A very similar observation already exists (same store, product, brand, pack size and date). Check the existing record, or save it anyway if it is a separate observation.', { duplicate: 'true' });
        }
        return ok(await saved(['observations', 'tasks', 'missions'], () => {
          const t = now();
          const o = { id: storage.nextId('observations'), ...value, task_id: null, is_demo: 0, created_at: t, updated_at: t };
          S.observations.push(o);
          linkTask(o);
          m.updated_at = t;
          return obsRow(o);
        }), 201);
      }
    }
    if (root === 'observations' && a && !b2) {
      const id = idOf(a);
      if (method === 'GET') {
        const o = getObs(id);
        const photos = await Promise.all(S.photos.filter((p) => p.observation_id === id).sort((x, y) => x.id - y.id).map(withUrl));
        return ok({ ...o, photos });
      }
      if (method === 'PUT') {
        const cur = getObs(id);
        const { errors, value } = validateObservation({ ...(body || {}), mission_id: cur.mission_id });
        if (Object.keys(errors).length) throw new HttpError(422, 'Validation failed.', errors);
        return ok(await saved(['observations', 'tasks'], () => { Object.assign(cur, value, { updated_at: now() }); linkTask(cur); return obsRow(cur); }));
      }
      if (method === 'DELETE') {
        getObs(id);
        let photoIds = [];
        await saved(['observations', 'photos', 'comments'], () => { photoIds = removeObservations((o) => o.id === id); });
        await storage.deleteBlobs(photoIds); dropUrls(photoIds);
        return ok({ deleted: id });
      }
    }
    if (root === 'observations' && a && b2 === 'photos' && method === 'POST') {
      const id = idOf(a); getObs(id);
      const files = body instanceof FormData ? body.getAll('photos').filter((f) => typeof f !== 'string') : [];
      if (!files.length) throw new HttpError(400, 'Choose at least one image file (field name "photos").');
      if (files.length > MAX_PHOTOS) throw new HttpError(400, `Upload at most ${MAX_PHOTOS} images at a time.`);
      for (const f of files) {
        if (!MIME_OK.includes(f.type)) throw new HttpError(400, 'Only JPEG, PNG, WebP or GIF images are allowed.');
        if (f.size > MAX_PHOTO_BYTES) throw new HttpError(400, 'Each image must be 5 MB or smaller.');
        const head = new Uint8Array(await f.slice(0, 12).arrayBuffer());
        if (sniffImage(head) !== f.type) throw new HttpError(400, `"${f.name}" is not a valid ${f.type} image.`);
      }
      const caption = String(body.get('caption') || '').trim().slice(0, 200);
      let rows;
      try { rows = await savePhotos(id, files, caption); }
      catch { await storage.reload().catch(() => undefined); throw new HttpError(500, 'Could not save the photo (browser storage may be full or blocked).'); }
      return ok(await Promise.all(rows.map(withUrl)), 201);
    }

    // ---------- Photos ----------
    if (root === 'photos' && !a && method === 'GET') {
      let rows = S.photos.map((p) => ({ p, o: getObs(p.observation_id) }));
      if (query.mission_id) rows = rows.filter(({ o }) => o.mission_id === (Number(query.mission_id) || 0));
      if (query.observation_id) rows = rows.filter(({ p }) => p.observation_id === (Number(query.observation_id) || 0));
      if (query.q) rows = rows.filter(({ p, o }) => [o.product_name, o.store_name, p.caption].some((f) => has(f, query.q)));
      rows.sort((x, y) => y.p.id - x.p.id);
      return ok(await Promise.all(rows.map(async ({ p, o }) => ({
        ...p, url: await urlFor(p), product_name: o.product_name, brand: o.brand, store_name: o.store_name,
        observed_on: o.observed_on, mission_id: o.mission_id, mission_title: getMission(o.mission_id).title,
      }))));
    }
    if (root === 'photos' && a) {
      const id = idOf(a);
      const p = S.photos.find((x) => x.id === id);
      if (!p) throw new HttpError(404, 'Photo not found.');
      if (method === 'PATCH') {
        const caption = String(body?.caption ?? '').trim();
        if (caption.length > 200) throw new HttpError(422, 'Validation failed.', { caption: 'Caption must be at most 200 characters.' });
        return ok(await withUrl(await saved(['photos'], () => { p.caption = caption; return { ...p }; })));
      }
      if (method === 'DELETE') {
        await saved(['photos'], () => { S.photos = S.photos.filter((x) => x.id !== id); });
        await storage.deleteBlobs([id]); dropUrls([id]);
        return ok({ deleted: id });
      }
    }

    // ---------- Analytics and reports ----------
    if (root === 'analytics' && method === 'GET') {
      const obs = filteredObservations({ mission_id: query.mission_id, category: query.category, store: query.store, brand: query.brand });
      const analytics = computeAnalytics(obs, { currency: query.currency || undefined });
      let coverage = null;
      if (query.mission_id) {
        const m = getMission(Number(query.mission_id) || 0);
        coverage = computeCoverage(parseStores(m.target_stores), S.tasks.filter((t) => t.mission_id === m.id), obs);
      }
      const uniq = (k) => [...new Set(obs.map((o) => o[k]))].sort();
      return ok({ ...analytics, coverage, filterOptions: { stores: uniq('store_name'), brands: uniq('brand'), categories: uniq('category') } });
    }
    if (root === 'reports' && a && method === 'GET') {
      const id = idOf(a);
      const input = reportInput(id);
      input.photos = await Promise.all(input.photos.map(withUrl));
      if (b2 === 'observations.csv') {
        const r = buildReport(input);
        return csv(`mission-${id}-observations.csv`, toCsv([
          { label: 'Observation ID', key: 'id' }, { label: 'Observed on', key: 'observed_on' },
          { label: 'Store', key: 'store_name' }, { label: 'Store location', key: 'store_location' },
          { label: 'Product', key: 'product_name' }, { label: 'Brand', key: 'brand' }, { label: 'Category', key: 'category' },
          { label: 'Price', key: 'price' }, { label: 'Currency', key: 'currency' },
          { label: 'Pack size', key: 'pack_size' }, { label: 'Pack unit', key: 'pack_unit' },
          { label: 'Unit price', key: 'unit_price' }, { label: 'Unit price basis', key: 'unit_label' },
          { label: 'Stock', key: 'stock' }, { label: 'Shelf placement', key: 'shelf_placement' }, { label: 'Promotion', key: 'promotion' },
          { label: 'Photos', key: 'photo_count' }, { label: 'Worker', key: 'worker_name' }, { label: 'Notes', key: 'notes' },
          { label: 'Demo data', get: () => (r.mission.is_demo ? 'yes' : 'no') },
        ], r.observations));
      }
      if (b2 === 'comparison.csv') {
        const r = buildReport(input, { currency: query.currency || undefined });
        return csv(`mission-${id}-product-comparison.csv`, toCsv([
          { label: 'Product', key: 'product_name' }, { label: 'Brand', key: 'brand' }, { label: 'Category', key: 'category' },
          { label: 'Currency', key: 'currency' }, { label: 'Stores', key: 'storeCount' }, { label: 'Observations', key: 'observations' },
          { label: 'Min price', key: 'min' }, { label: 'Max price', key: 'max' }, { label: 'Average price', key: 'avg' },
          { label: 'Spread %', key: 'spreadPct' }, { label: 'Cheapest store', key: 'cheapestStore' }, { label: 'Most expensive store', key: 'mostExpensiveStore' },
        ], r.analytics.products));
      }
      if (!b2) return ok(buildReport(input, { currency: query.currency || undefined }));
    }

    // ---------- Demonstration data ----------
    if (root === 'demo' && method === 'POST' && a === 'reload') return ok(await reloadDemo());
    if (root === 'demo' && method === 'DELETE') return ok(await removeDemo());
    if (root === 'meta' && method === 'GET') return ok({ stock: STOCK_LEVELS, missionStatuses: MISSION_STATUSES });

    throw new HttpError(404, 'Not found.');
  }

  async function removeDemo() {
    const demoMissionIds = new Set(S.missions.filter((m) => m.is_demo).map((m) => m.id));
    let photoIds = [];
    await saved(['missions', 'tasks', 'observations', 'photos', 'comments'], () => {
      photoIds = removeObservations((o) => demoMissionIds.has(o.mission_id));
      S.tasks = S.tasks.filter((t) => !demoMissionIds.has(t.mission_id));
      S.comments = S.comments.filter((c) => !demoMissionIds.has(c.mission_id));
      S.missions = S.missions.filter((m) => !demoMissionIds.has(m.id));
      S.flags.demoSeeded = true;
    });
    await storage.deleteBlobs(photoIds); dropUrls(photoIds);
    return { removedMissions: demoMissionIds.size };
  }

  /** Replace the demonstration missions with a fresh copy. Records you entered yourself are not touched. */
  async function reloadDemo() {
    await removeDemo();
    const demo = buildDemoData({ nextId: storage.nextId, now: now() });
    for (const b of demo.blobs) await storage.putBlob(b.id, b.mime, b.data);
    await saved(['missions', 'tasks', 'observations', 'photos', 'comments'], () => {
      S.missions.push(...demo.missions); S.tasks.push(...demo.tasks); S.observations.push(...demo.observations);
      S.photos.push(...demo.photos); S.comments.push(...demo.comments);
      S.flags.demoSeeded = true;
    });
    return { missions: demo.missions.length, photos: demo.photos.length, observations: demo.observations.length };
  }

  /** Load demonstration data the first time the app is opened in this browser. */
  async function ensureDemo() {
    if (!S.flags.demoSeeded && S.missions.length === 0) await reloadDemo();
    else if (!S.flags.demoSeeded) { S.flags.demoSeeded = true; await storage.save([]); }
  }

  /** Same call shape as an HTTP client: returns { status, data } and never throws for HTTP-style errors. */
  // Calls run one at a time. Before any change, the records are re-read from the browser database so that a second
  // open tab can never overwrite records saved by the first one with an out-of-date copy.
  let queue = Promise.resolve();
  async function run(method, url, body) {
    const u = new URL(url, 'http://local');
    const query = Object.fromEntries(u.searchParams.entries());
    try {
      if (method.toUpperCase() !== 'GET') await storage.reload();
      return await handle(method.toUpperCase(), u.pathname, query, body);
    } catch (e) {
      if (e instanceof HttpError) return { status: e.status, data: { error: e.message, ...(e.errors ? { errors: e.errors } : {}) } };
      return { status: 500, data: { error: `Unexpected error: ${e && e.message ? e.message : 'unknown'}` } };
    }
  }
  function call(method, url, body) {
    const result = queue.then(() => run(method, url, body));
    queue = result.then(() => undefined, () => undefined);
    return result;
  }

  return { call, ensureDemo, reloadDemo, removeDemo };
}
