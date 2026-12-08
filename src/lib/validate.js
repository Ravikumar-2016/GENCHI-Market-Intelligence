export const MISSION_STATUSES = ['draft', 'active', 'completed', 'cancelled'];
export const TASK_STATUSES = ['pending', 'in_progress', 'completed'];
export const STOCK_LEVELS = ['in_stock', 'low_stock', 'out_of_stock'];
export const PACK_UNITS = ['g', 'kg', 'ml', 'l', 'pcs'];
export const CURRENCIES = ['JPY', 'USD', 'EUR', 'GBP', 'INR'];

const str = (v) => (v === undefined || v === null ? '' : String(v).trim());

export function isValidDate(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

function lenCheck(errors, field, value, min, max, label) {
  if (value.length < min) errors[field] = min === 1 ? `${label} is required.` : `${label} must be at least ${min} characters.`;
  else if (value.length > max) errors[field] = `${label} must be at most ${max} characters.`;
}

export function parseStores(input) {
  const raw = Array.isArray(input) ? input.join('\n') : str(input);
  const seen = new Set();
  const out = [];
  for (const part of raw.split(/[\n,]/)) {
    const s = part.trim();
    if (!s) continue;
    const k = s.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(s);
  }
  return out;
}

export function validateMission(body) {
  const errors = {};
  const v = {
    title: str(body.title),
    company: str(body.company),
    objective: str(body.objective),
    country: str(body.country),
    city: str(body.city),
    category: str(body.category),
    instructions: str(body.instructions),
    deadline: str(body.deadline),
    status: str(body.status) || 'draft',
  };
  lenCheck(errors, 'title', v.title, 3, 120, 'Title');
  lenCheck(errors, 'company', v.company, 1, 100, 'Company name');
  lenCheck(errors, 'objective', v.objective, 10, 1000, 'Research objective');
  lenCheck(errors, 'country', v.country, 2, 60, 'Country');
  lenCheck(errors, 'city', v.city, 1, 60, 'City');
  lenCheck(errors, 'category', v.category, 1, 60, 'Product category');
  if (v.instructions.length > 2000) errors.instructions = 'Instructions must be at most 2000 characters.';
  if (!isValidDate(v.deadline)) errors.deadline = 'Deadline must be a valid date (YYYY-MM-DD).';
  if (!MISSION_STATUSES.includes(v.status)) errors.status = `Status must be one of: ${MISSION_STATUSES.join(', ')}.`;
  const stores = parseStores(body.target_stores);
  if (stores.length === 0) errors.target_stores = 'Add at least one target store.';
  if (stores.length > 30) errors.target_stores = 'At most 30 target stores are allowed.';
  if (stores.some((s) => s.length > 100)) errors.target_stores = 'Store names must be at most 100 characters.';
  return { errors, value: { ...v, stores } };
}

export function validateObservation(body, now = new Date()) {
  const errors = {};
  const v = {
    mission_id: Number(body.mission_id),
    store_name: str(body.store_name),
    store_location: str(body.store_location),
    product_name: str(body.product_name),
    brand: str(body.brand),
    category: str(body.category),
    currency: str(body.currency).toUpperCase() || 'JPY',
    stock: str(body.stock) || 'in_stock',
    shelf_placement: str(body.shelf_placement),
    promotion: str(body.promotion),
    observed_on: str(body.observed_on),
    notes: str(body.notes),
    worker_name: str(body.worker_name),
    price: null,
    pack_size: null,
    pack_unit: null,
  };
  if (!Number.isInteger(v.mission_id) || v.mission_id < 1) errors.mission_id = 'Mission is required.';
  lenCheck(errors, 'store_name', v.store_name, 1, 100, 'Store name');
  if (v.store_location.length > 200) errors.store_location = 'Store location must be at most 200 characters.';
  lenCheck(errors, 'product_name', v.product_name, 1, 120, 'Product name');
  lenCheck(errors, 'brand', v.brand, 1, 60, 'Brand');
  lenCheck(errors, 'category', v.category, 1, 60, 'Category');
  if (v.shelf_placement.length > 120) errors.shelf_placement = 'Shelf placement must be at most 120 characters.';
  if (v.promotion.length > 200) errors.promotion = 'Promotion must be at most 200 characters.';
  if (v.notes.length > 1000) errors.notes = 'Notes must be at most 1000 characters.';
  if (v.worker_name.length > 60) errors.worker_name = 'Worker name must be at most 60 characters.';

  const priceRaw = body.price;
  const price = typeof priceRaw === 'number' ? priceRaw : Number(str(priceRaw));
  if (priceRaw === undefined || priceRaw === null || str(priceRaw) === '' || !Number.isFinite(price)) errors.price = 'Price must be a number.';
  else if (price < 0) errors.price = 'Price cannot be negative.';
  else if (price > 10_000_000) errors.price = 'Price is too large.';
  else v.price = price;

  if (!CURRENCIES.includes(v.currency)) errors.currency = `Currency must be one of: ${CURRENCIES.join(', ')}.`;
  if (!STOCK_LEVELS.includes(v.stock)) errors.stock = 'Stock availability is invalid.';

  const hasSize = body.pack_size !== undefined && body.pack_size !== null && str(body.pack_size) !== '';
  const hasUnit = str(body.pack_unit) !== '';
  if (hasSize || hasUnit) {
    const size = Number(str(body.pack_size));
    if (!hasSize || !Number.isFinite(size) || size <= 0) errors.pack_size = 'Packaging size must be a positive number.';
    else v.pack_size = size;
    if (!hasUnit || !PACK_UNITS.includes(str(body.pack_unit))) errors.pack_unit = `Unit must be one of: ${PACK_UNITS.join(', ')}.`;
    else v.pack_unit = str(body.pack_unit);
  }

  if (!isValidDate(v.observed_on)) errors.observed_on = 'Observation date must be a valid date (YYYY-MM-DD).';
  else {
    const limit = new Date(now.getTime() + 24 * 3600 * 1000).toISOString().slice(0, 10);
    if (v.observed_on > limit) errors.observed_on = 'Observation date cannot be in the future.';
  }
  return { errors, value: v };
}
