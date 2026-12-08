// Browser storage for GENCHI Market Intelligence.
// Records live in memory while the app runs and are written to IndexedDB after every change.
// Photos are stored in IndexedDB as binary data. Nothing leaves the browser.

export const TABLES = ['missions', 'tasks', 'observations', 'photos', 'comments'];
const DB_NAME = 'genchi-market-intelligence';

const wrap = (req) => new Promise((resolve, reject) => {
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
});
const done = (tx) => new Promise((resolve, reject) => {
  tx.oncomplete = () => resolve();
  tx.onerror = () => reject(tx.error);
  tx.onabort = () => reject(tx.error || new Error('Storage transaction aborted.'));
});

export async function openStorage(name = DB_NAME) {
  const idb = await new Promise((resolve, reject) => {
    const req = indexedDB.open(name, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const t of TABLES) db.createObjectStore(t, { keyPath: 'id' });
      db.createObjectStore('blobs', { keyPath: 'id' });
      db.createObjectStore('meta', { keyPath: 'key' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

  const state = { seq: {}, flags: {} };
  for (const t of TABLES) { state[t] = []; state.seq[t] = 0; }

  async function load() {
    const tx = idb.transaction([...TABLES, 'meta'], 'readonly');
    const reads = TABLES.map((t) => wrap(tx.objectStore(t).getAll()));
    const metaRows = await wrap(tx.objectStore('meta').getAll());
    const results = await Promise.all(reads);
    TABLES.forEach((t, i) => { state[t] = results[i]; state.seq[t] = 0; });
    state.flags = {};
    for (const row of metaRows) {
      if (row.key === 'seq') state.seq = { ...state.seq, ...row.value };
      else state.flags[row.key] = row.value;
    }
    for (const t of TABLES) for (const r of state[t]) state.seq[t] = Math.max(state.seq[t], r.id);
  }
  await load();

  return {
    state,
    nextId(table) { state.seq[table] += 1; return state.seq[table]; },
    /** Write the given tables (and counters/flags) to IndexedDB in one transaction. */
    async save(tables) {
      const list = [...new Set(tables)];
      const tx = idb.transaction([...list, 'meta'], 'readwrite');
      for (const t of list) {
        const store = tx.objectStore(t);
        store.clear();
        for (const r of state[t]) store.put(r);
      }
      const meta = tx.objectStore('meta');
      meta.put({ key: 'seq', value: state.seq });
      for (const [k, v] of Object.entries(state.flags)) meta.put({ key: k, value: v });
      await done(tx);
    },
    /** Discard unsaved in-memory changes (used after a failed save). */
    reload: load,
    async putBlob(id, mime, data) {
      const tx = idb.transaction('blobs', 'readwrite');
      tx.objectStore('blobs').put({ id, mime, data });
      await done(tx);
    },
    async getBlob(id) {
      const row = await wrap(idb.transaction('blobs', 'readonly').objectStore('blobs').get(id));
      return row ? new Blob([row.data], { type: row.mime }) : null;
    },
    async deleteBlobs(ids) {
      if (!ids.length) return;
      const tx = idb.transaction('blobs', 'readwrite');
      for (const id of ids) tx.objectStore('blobs').delete(id);
      await done(tx);
    },
    async clearBlobs() {
      const tx = idb.transaction('blobs', 'readwrite');
      tx.objectStore('blobs').clear();
      await done(tx);
    },
    close() { idb.close(); },
  };
}
