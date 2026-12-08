import 'fake-indexeddb/auto';
import { openStorage } from '../src/local/storage.js';
import { createLocalApi } from '../src/local/api.js';

export const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');

let n = 0;
/** A fresh in-memory IndexedDB (fake-indexeddb) with the real storage and API code on top. */
export async function startApp(name = `test-db-${++n}-${Date.now()}`) {
  const storage = await openStorage(name);
  const api = createLocalApi(storage);
  return { name, storage, api, call: api.call, close: () => storage.close() };
}

export const missionBody = (over = {}) => ({
  title: 'Tea price scan', company: 'Test Co', objective: 'Compare tea prices in two stores.',
  country: 'Japan', city: 'Tokyo', category: 'Beverages', target_stores: 'Store A\nStore B', instructions: 'Record prices.',
  deadline: '2026-12-30', status: 'active', ...over,
});

export const obsBody = (missionId, over = {}) => ({
  mission_id: missionId, store_name: 'Store A', store_location: 'Tokyo', product_name: 'Green Tea', brand: 'Midori', category: 'Beverages',
  price: 150, currency: 'JPY', pack_size: 500, pack_unit: 'ml', stock: 'in_stock', shelf_placement: 'Eye level', promotion: '',
  observed_on: '2026-12-01', notes: '', worker_name: 'Tester', ...over,
});
