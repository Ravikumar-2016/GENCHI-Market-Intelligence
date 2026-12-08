export type MissionStatus = 'draft' | 'active' | 'completed' | 'cancelled';
export type TaskStatus = 'pending' | 'in_progress' | 'completed';
export type Stock = 'in_stock' | 'low_stock' | 'out_of_stock';

export interface Mission {
  id: number; title: string; company: string; objective: string; country: string; city: string; category: string;
  target_stores: string; instructions: string; deadline: string; status: MissionStatus; is_demo: number;
  tasks_total: number; tasks_completed: number; observation_count: number; progress_pct: number;
  created_at: string; updated_at: string;
}
export interface Task { id: number; mission_id: number; store_name: string; status: TaskStatus; completed_at: string | null; observation_count: number }
export interface Coverage {
  targetCount: number; visitedCount: number; visitedPct: number; notVisited: string[]; extraStores: string[];
  tasksTotal: number; tasksCompleted: number; progressPct: number;
}
export interface MissionDetail extends Mission { tasks: Task[]; coverage: Coverage }

export interface Observation {
  id: number; mission_id: number; task_id: number | null; mission_title: string;
  store_name: string; store_location: string; product_name: string; brand: string; category: string;
  price: number; currency: string; pack_size: number | null; pack_unit: string | null; stock: Stock;
  shelf_placement: string; promotion: string; observed_on: string; notes: string; worker_name: string;
  photo_count: number; is_demo: number;
}
export interface Photo {
  id: number; observation_id: number; filename: string; original_name: string; caption: string; url: string;
  product_name: string; brand: string; store_name: string; observed_on: string; mission_id: number; mission_title: string;
}
export interface Comment { id: number; mission_id: number; observation_id: number | null; author: string; body: string; created_at: string }

export interface ProductRow {
  product_name: string; brand: string; category: string; currency: string; observations: number; storeCount: number;
  min: number; max: number; avg: number; spreadPct: number | null; cheapestStore: string; mostExpensiveStore: string;
  stores: { store: string; price: number; stock: Stock; promotion: string }[];
}
export interface BrandRow { brand: string; observations: number; distinctProducts: number; storeCount: number; avgPrice: number | null; currency: string; availabilityPct: number | null; promotions: number }
export interface StoreRow { store: string; location: string; observations: number; avgPrice: number | null; currency: string; priceIndex: number | null; availabilityPct: number | null; outOfStock: number; promotions: number }
export interface UnitRow { id: number; product_name: string; brand: string; store: string; price: number; pack_size: number; pack_unit: string; unitPrice: number; unitLabel: string }

export interface Analytics {
  totals: { observations: number; stores: number; brands: number; distinctProducts: number; promotions: number };
  currencies: string[]; currency: string | null;
  priceStats: { currency: string; count: number; min: number; max: number; avg: number; median: number; minObservation: Observation; maxObservation: Observation } | null;
  products: ProductRow[]; storeIndex: { store: string; index: number; comparableProducts: number }[];
  brands: BrandRow[]; stores: StoreRow[]; unitRows: UnitRow[];
  availability: { availablePct: number | null; inStock: number; lowStock: number; outOfStock: number; outOfStockList: { product_name: string; brand: string; store: string }[] };
  categoryDistribution: { name: string; count: number }[];
  coverage?: Coverage | null;
  filterOptions?: { stores: string[]; brands: string[]; categories: string[] };
}

export interface Report {
  generatedAt: string; mission: Mission; coverage: Coverage; tasks: Task[]; storesSurveyed: StoreRow[];
  observations: (Observation & { unit_price: number | null; unit_label: string | null })[];
  analytics: Analytics; findings: string[];
  summary: { headline: string; highlights: { label: string; value: string }[] };
  workerObservations: { comments: Comment[]; notes: { observation_id: number; store: string; product: string; notes: string; worker: string; observed_on: string }[] };
  photos: { id: number; observation_id: number; url: string; caption: string; original_name: string }[];
  photoCount: number; limitations: string[];
}

export interface Dashboard {
  totals: { missions: number; active: number; completed: number; storesSurveyed: number; productsRecorded: number; distinctProducts: number; photos: number; avgProgressPct: number };
  missionsByStatus: { name: string; count: number }[];
  observationsByCategory: { name: string; count: number }[];
  observationsByDate: { date: string; count: number }[];
  missionProgress: { id: number; title: string; status: MissionStatus; progress_pct: number; deadline: string }[];
  recent: { type: 'observation' | 'comment' | 'mission'; at: string; mission_id: number; text: string }[];
}
