// Shared (client + server) vocabulary: provenance classes, statuses, colours, units.

export const VERIFICATION = {
  officially_verified: { label: 'Officially verified', short: 'Official', color: '#34d399', rank: 6 },
  developer_reported: { label: 'Developer-reported', short: 'Developer', color: '#22d3ee', rank: 5 },
  market_reported: { label: 'Market-reported', short: 'Market', color: '#a5b4fc', rank: 4 },
  user_submitted: { label: 'User/community-submitted', short: 'Community', color: '#fbbf24', rank: 3 },
  estimated: { label: 'Estimated', short: 'Estimated', color: '#fb923c', rank: 2 },
  unavailable: { label: 'Unavailable', short: 'Unavailable', color: '#64748b', rank: 1 },
} as const;
export type Verification = keyof typeof VERIFICATION;

// Legend required by the product spec
export const STATUS_STYLE: Record<string, { label: string; color: string }> = {
  completed: { label: 'Completed / ready-to-move', color: '#22c55e' },
  under_construction: { label: 'Under construction', color: '#f59e0b' },
  upcoming: { label: 'Upcoming / pre-launch', color: '#3b82f6' },
  delayed: { label: 'Delayed', color: '#ef4444' },
  stalled: { label: 'Stalled', color: '#ef4444' },
  inactive: { label: 'Inactive', color: '#6b7280' },
  unknown: { label: 'Status unavailable', color: '#6b7280' },
};
export const CATEGORY_STYLE: Record<string, { label: string; color: string | null }> = {
  residential: { label: 'Residential', color: null },
  commercial: { label: 'Commercial', color: '#a855f7' },
  mixed_use: { label: 'Mixed-use', color: null },
  industrial: { label: 'Industrial', color: '#94a3b8' },
  plotted: { label: 'Plotted development', color: '#f97316' },
  other: { label: 'Other', color: null },
};
export const LAND_COLOR = '#facc15';

/** Marker colour: commercial/plotted override status per spec legend; delayed/stalled only shown red when status_verified. */
export function projectColor(category: string, status: string, statusVerified: boolean): string {
  if (category === 'commercial') return CATEGORY_STYLE.commercial.color!;
  if (category === 'plotted') return CATEGORY_STYLE.plotted.color!;
  if ((status === 'delayed' || status === 'stalled') && !statusVerified) return STATUS_STYLE.unknown.color;
  return (STATUS_STYLE[status] ?? STATUS_STYLE.unknown).color;
}

export const INFRA_STATUS: Record<string, { label: string; dash: boolean }> = {
  operational: { label: 'Operational', dash: false },
  under_construction: { label: 'Under construction', dash: true },
  approved: { label: 'Approved', dash: true },
  proposed: { label: 'Proposed', dash: true },
  cancelled: { label: 'Cancelled', dash: true },
  unknown: { label: 'Status not verified', dash: false },
};

export const AREA_BASIS: Record<string, string> = {
  carpet: 'Carpet area', builtup: 'Built-up area', super_builtup: 'Super built-up area', plot: 'Plot area', unknown: 'Area basis not stated',
};

export const JURISDICTION_LABEL: Record<string, string> = {
  amc_ward_dataset: 'Inside mapped AMC wards',
  outside_mapped_amc: 'Outside mapped AMC wards',
  gandhinagar_city: 'Gandhinagar (separate city)',
  gift_city: 'GIFT City (separate authority)',
  dholera_sir: 'Dholera SIR (regional)',
  separate_town: 'Separate town',
  corridor: 'Road corridor',
  unknown: 'Jurisdiction unverified',
};

// ---- Area units ---------------------------------------------------------
export const AREA_UNITS = {
  sqft: { label: 'sq ft', perSqm: 10.7639104 },
  sqyd: { label: 'sq yd', perSqm: 1.19599005 },
  sqm: { label: 'sq m', perSqm: 1 },
  acre: { label: 'acre', perSqm: 1 / 4046.8564224 },
  hectare: { label: 'hectare', perSqm: 1 / 10000 },
  vigha: { label: 'vigha (Gujarat, 1 vigha = 17,424 sq ft; varies locally)', perSqm: 10.7639104 / 17424 },
} as const;
export type AreaUnit = keyof typeof AREA_UNITS;
export const convertArea = (value: number, from: AreaUnit, to: AreaUnit) => (value / AREA_UNITS[from].perSqm) * AREA_UNITS[to].perSqm;
/** Convert a price-per-unit-area rate between units (rate per sqft -> per sqyd multiplies by 9, etc.) */
export const convertRate = (rate: number, from: AreaUnit, to: AreaUnit) => (rate * AREA_UNITS[from].perSqm) / AREA_UNITS[to].perSqm;

export const RATE_UNIT_TO_AREA: Record<string, AreaUnit | null> = { per_sqft: 'sqft', per_sqyd: 'sqyd', per_sqm: 'sqm', per_acre: 'acre', per_month: null, per_sqft_month: null };

// ---- Formatting -----------------------------------------------------------
export function inr(v: number | null | undefined, opts: { compact?: boolean } = {}) {
  if (v == null || !Number.isFinite(Number(v))) return '—';
  const n = Number(v);
  if (opts.compact !== false) {
    if (Math.abs(n) >= 1e7) return `₹${(n / 1e7).toFixed(2)} Cr`;
    if (Math.abs(n) >= 1e5) return `₹${(n / 1e5).toFixed(2)} L`;
  }
  return `₹${Math.round(n).toLocaleString('en-IN')}`;
}
export const num = (v: number | null | undefined, d = 0) => (v == null || !Number.isFinite(Number(v)) ? '—' : Number(v).toLocaleString('en-IN', { maximumFractionDigits: d }));
export const fmtDate = (v: string | null | undefined) => (v ? new Date(v).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' }) : '—');
