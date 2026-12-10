// Filter model shared by map, list, URL state, assistant and API.
export interface Filters {
  q?: string;
  categories?: string[];
  statuses?: string[];
  developer?: string;      // developer slug
  locality?: string;       // locality slug
  configs?: string[];      // e.g. "3 BHK"
  budgetMax?: number;      // INR (uses latest asking amount_min)
  budgetMin?: number;
  rateMin?: number;        // INR per sq ft (any basis — flagged)
  rateMax?: number;
  launchFrom?: number;     // year
  launchTo?: number;
  possessionTo?: number;   // year
  reraOnly?: boolean;
  metroKm?: number;        // within X km of a metro station
  roadKm?: number;         // within X km of a motorway/trunk road
  minAvailable?: number;
  verification?: string[];
  includeDemo?: boolean;   // default true while no verified records exist
  year?: number;           // timeline: show records launched on/before this year
  updatedSinceDays?: number;
}

export const DEFAULT_FILTERS: Filters = { includeDemo: true };

const ARR = ['categories', 'statuses', 'configs', 'verification'] as const;
const NUMS = ['budgetMax', 'budgetMin', 'rateMin', 'rateMax', 'launchFrom', 'launchTo', 'possessionTo', 'metroKm', 'roadKm', 'minAvailable', 'year', 'updatedSinceDays'] as const;

export function filtersToParams(f: Filters, p = new URLSearchParams()) {
  if (f.q) p.set('q', f.q);
  for (const k of ARR) if (f[k]?.length) p.set(k, f[k]!.join(','));
  for (const k of NUMS) if (f[k] != null && Number.isFinite(f[k])) p.set(k, String(f[k]));
  if (f.developer) p.set('developer', f.developer);
  if (f.locality) p.set('locality', f.locality);
  if (f.reraOnly) p.set('reraOnly', '1');
  if (f.includeDemo === false) p.set('includeDemo', '0');
  return p;
}

export function paramsToFilters(p: URLSearchParams): Filters {
  const f: Filters = { includeDemo: p.get('includeDemo') !== '0' };
  if (p.get('q')) f.q = p.get('q')!.slice(0, 200);
  for (const k of ARR) { const v = p.get(k); if (v) (f as any)[k] = v.split(',').filter(Boolean).slice(0, 20); }
  for (const k of NUMS) { const v = p.get(k); if (v != null && v !== '' && Number.isFinite(Number(v))) (f as any)[k] = Number(v); }
  if (p.get('developer')) f.developer = p.get('developer')!;
  if (p.get('locality')) f.locality = p.get('locality')!;
  if (p.get('reraOnly') === '1') f.reraOnly = true;
  return f;
}

export function activeFilterCount(f: Filters) {
  let n = 0;
  for (const [k, v] of Object.entries(f)) {
    if (k === 'includeDemo' || v == null || v === '' || (Array.isArray(v) && !v.length)) continue;
    n++;
  }
  return n;
}
