// ALL names, stores, brands and prices below are FICTIONAL demonstration data.
// They are not real market research and do not describe real stores, brands or prices.

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function placeholderSvg(product, store, n) {
  const hues = [200, 150, 30, 280, 340, 60];
  const h = hues[n % hues.length];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="420" viewBox="0 0 640 420">
<rect width="640" height="420" fill="hsl(${h},45%,92%)"/>
<rect x="24" y="24" width="592" height="372" fill="none" stroke="hsl(${h},40%,55%)" stroke-width="3" stroke-dasharray="10 8"/>
<text x="320" y="170" font-family="Arial, sans-serif" font-size="26" text-anchor="middle" fill="hsl(${h},40%,30%)">DEMO PHOTO PLACEHOLDER</text>
<text x="320" y="215" font-family="Arial, sans-serif" font-size="22" text-anchor="middle" fill="#333">${esc(product)}</text>
<text x="320" y="250" font-family="Arial, sans-serif" font-size="18" text-anchor="middle" fill="#555">${esc(store)}</text>
<text x="320" y="360" font-family="Arial, sans-serif" font-size="14" text-anchor="middle" fill="#777">Fictional demonstration image, not a real photograph</text>
</svg>`;
}

const MISSIONS = [
  {
    key: 'bev', title: 'DEMO: Ready-to-Drink Tea and Water Scan', company: 'Demo Beverages GmbH (fictional)',
    objective: 'Compare shelf prices, pack sizes, availability and promotions of ready-to-drink tea and water products in Tokyo stores. (Demonstration data, not real research.)',
    country: 'Japan', city: 'Tokyo', category: 'Beverages', deadline: '2026-12-15', status: 'completed',
    instructions: 'Visit each listed store. For every product on the shelf in the chilled drinks section record price (tax included), pack size, stock level, shelf position and any promotion. Take one photo of the shelf label per product where allowed. Ask staff before photographing.',
    stores: [
      { name: 'Demo Convenience Store - Shibuya', loc: 'Shibuya, Tokyo', adj: +10, place: 'Eye level, chilled door 2' },
      { name: 'Demo Convenience Store - Shinjuku', loc: 'Shinjuku, Tokyo', adj: +10, place: 'Middle shelf, chilled door 1' },
      { name: 'Demo Supermarket - Ueno', loc: 'Ueno, Tokyo', adj: -20, place: 'Bottom shelf, drinks aisle' },
      { name: 'Demo Drugstore - Akihabara', loc: 'Akihabara, Tokyo', adj: -10, place: 'End-cap display' },
    ],
    products: [
      ['Midori Green Tea', 'Midori', 150, 500, 'ml'], ['Midori Barley Tea', 'Midori', 150, 600, 'ml'],
      ['Kaze Mineral Water', 'Kaze', 110, 500, 'ml'], ['Kaze Sparkling Water', 'Kaze', 130, 500, 'ml'],
      ['Sakura Peach Tea', 'Sakuraya', 160, 500, 'ml'], ['Tora Cola', 'Tora', 160, 500, 'ml'],
      ['Hoshi Sports Drink', 'Hoshi', 150, 500, 'ml'], ['Hoshi Coffee Latte', 'Hoshi', 130, 240, 'ml'],
    ],
    taskStatus: ['completed', 'completed', 'completed', 'completed'], date0: '2026-12-01', worker: 'KUROKO Demo A',
    promos: { '0:1': '2 for 250 JPY', '1:5': '10 JPY off this week', '3:4': 'Buy 3 get 1 free' },
    stock: { '0:3': 'low_stock', '1:4': 'out_of_stock', '2:7': 'low_stock', '3:2': 'out_of_stock' },
    comments: ['Shelf labels at the drugstore are in Japanese only; prices read from the label.', 'Convenience store prices were identical across the two branches visited for most items.'],
  },
  {
    key: 'snack', title: 'DEMO: Convenience Store Snack Comparison', company: 'Demo Snacks Ltd (fictional)',
    objective: 'Compare snack prices and price per 100 g across convenience stores in Osaka, and note which snacks are promoted. (Demonstration data, not real research.)',
    country: 'Japan', city: 'Osaka', category: 'Snacks', deadline: '2026-12-20', status: 'active',
    instructions: 'Record the snack aisle products listed in the brief. Include grams or pieces from the package. Note end-of-aisle promotions.',
    stores: [
      { name: 'Demo Convenience Store - Namba', loc: 'Namba, Osaka', adj: 0, place: 'Snack aisle, eye level' },
      { name: 'Demo Convenience Store - Umeda', loc: 'Umeda, Osaka', adj: +8, place: 'Snack aisle, top shelf' },
      { name: 'Demo Convenience Store - Tennoji', loc: 'Tennoji, Osaka', adj: -5, place: 'Checkout counter display' },
    ],
    products: [
      ['Kome Rice Crackers', 'Kome', 198, 85, 'g'], ['Umi Seaweed Chips', 'Umi', 178, 50, 'g'],
      ['Pika Potato Crisps Salted', 'Pika', 168, 60, 'g'], ['Pika Choco Biscuit Sticks', 'Pika', 148, 40, 'g'],
      ['Kome Roasted Beans', 'Kome', 248, 100, 'g'], ['Fuwa Gummy Fruit Mix', 'Fuwa', 158, 80, 'g'],
      ['Fuwa Matcha Cookies', 'Fuwa', 328, 8, 'pcs'],
    ],
    taskStatus: ['completed', 'in_progress', 'pending'], date0: '2026-12-04', worker: 'KUROKO Demo B', onlyStores: 2,
    promos: { '0:2': 'Spring-roll bundle 2 for 300 JPY', '1:5': 'Buy 2 get 10% off' },
    stock: { '1:1': 'out_of_stock', '0:4': 'low_stock' },
    comments: ['Tennoji branch not visited yet; planned for the next shift.'],
  },
  {
    key: 'cos', title: 'DEMO: Cosmetics Market Survey', company: 'Demo Beauty Co (fictional)',
    objective: 'Survey prices and availability of basic skincare and sheet masks in Kyoto stores and record any promotional offers. (Demonstration data, not real research.)',
    country: 'Japan', city: 'Kyoto', category: 'Cosmetics', deadline: '2026-12-27', status: 'active',
    instructions: 'Record skincare items from the main shelf and the promotional shelf. Capture the ingredient claim printed on the front of the pack in the notes field.',
    stores: [
      { name: 'Demo Drugstore - Kawaramachi', loc: 'Kawaramachi, Kyoto', adj: 0, place: 'Skincare wall, eye level' },
      { name: 'Demo Department Store - Kyoto Station', loc: 'Kyoto Station, Kyoto', adj: +60, place: 'Beauty floor counter' },
      { name: 'Demo Variety Store - Shijo', loc: 'Shijo, Kyoto', adj: -40, place: 'Promotion shelf' },
    ],
    products: [
      ['Yuzu Hydrating Lotion', 'Yuzuka', 980, 200, 'ml'], ['Yuzu Milky Lotion', 'Yuzuka', 1080, 150, 'ml'],
      ['Rice Bran Face Wash', 'Komeno', 780, 120, 'g'], ['Sheet Mask Green Tea', 'Komeno', 650, 7, 'pcs'],
      ['Camellia Hand Cream', 'Tsubaki Lab', 540, 50, 'g'], ['Sunscreen Gel SPF50', 'Hinata', 1180, 90, 'g'],
    ],
    taskStatus: ['completed', 'in_progress', 'in_progress'], date0: '2026-12-05', worker: 'KUROKO Demo C',
    promos: { '2:3': '3 masks for 1,500 JPY', '0:5': 'Free sample pouch' },
    stock: { '1:2': 'out_of_stock', '2:4': 'low_stock' },
    comments: ['The department store counter did not allow photographs, so no photos for those items.'],
    noPhotoStore: 1,
  },
];


/** Build the demonstration records in memory. Returns plain arrays; the caller stores them. */
export function buildDemoData({ nextId, now }) {
  const out = { missions: [], tasks: [], observations: [], photos: [], comments: [], blobs: [] };
  const enc = new TextEncoder();
  let photoSeq = 0;
  for (const m of MISSIONS) {
    const mid = nextId('missions');
    out.missions.push({
      id: mid, title: m.title, company: m.company, objective: m.objective, country: m.country, city: m.city, category: m.category,
      target_stores: m.stores.map((s) => s.name).join('\n'), instructions: m.instructions, deadline: m.deadline, status: m.status,
      is_demo: 1, created_at: now, updated_at: now,
    });
    const taskIds = m.stores.map((s, i) => {
      const id = nextId('tasks');
      out.tasks.push({ id, mission_id: mid, store_name: s.name, status: m.taskStatus[i], completed_at: m.taskStatus[i] === 'completed' ? '2026-12-07 10:00:00' : null });
      return id;
    });
    const storeLimit = m.onlyStores ?? m.stores.length;
    m.stores.slice(0, storeLimit).forEach((s, si) => {
      m.products.forEach((p, pi) => {
        const key = `${si}:${pi}`;
        const wobble = ((si * 7 + pi * 3) % 4) * 2; // small deterministic variation
        const price = Math.max(50, p[2] + s.adj + wobble - 3);
        const day = Number(m.date0.slice(-2)) + (si % 3);
        const oid = nextId('observations');
        out.observations.push({
          id: oid, mission_id: mid, task_id: taskIds[si], store_name: s.name, store_location: s.loc,
          product_name: p[0], brand: p[1], category: m.category, price, currency: 'JPY', pack_size: p[3], pack_unit: p[4],
          stock: m.stock[key] || 'in_stock', shelf_placement: s.place, promotion: m.promos[key] || '',
          observed_on: `${m.date0.slice(0, 8)}${String(day).padStart(2, '0')}`,
          notes: m.stock[key] === 'out_of_stock' ? 'Shelf slot empty with the price label still showing.' : '',
          worker_name: m.worker, is_demo: 1, created_at: now, updated_at: now,
        });
        if ((si + pi) % 3 === 0 && si !== m.noPhotoStore) {
          photoSeq += 1;
          const pid = nextId('photos');
          const svg = placeholderSvg(p[0], s.name, photoSeq);
          const data = enc.encode(svg).buffer;
          out.blobs.push({ id: pid, mime: 'image/svg+xml', data });
          out.photos.push({ id: pid, observation_id: oid, filename: `demo-${String(photoSeq).padStart(3, '0')}.svg`, original_name: `demo-${String(photoSeq).padStart(3, '0')}.svg`,
            mime: 'image/svg+xml', size: data.byteLength, caption: `Shelf label: ${p[0]} (demo placeholder)`, created_at: now });
        }
      });
    });
    for (const c of m.comments) out.comments.push({ id: nextId('comments'), mission_id: mid, observation_id: null, author: m.worker, body: c, created_at: now });
  }
  return out;
}
