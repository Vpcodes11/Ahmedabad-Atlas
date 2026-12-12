// Source policy: drops sources whose terms of use or robots.txt forbid automated collection or reuse
// (config/source_policy.json). Records left with no permitted source are removed; project fields that only
// an excluded source supported are cleared.
import fs from 'node:fs';
const POLICY = JSON.parse(fs.readFileSync(new URL('../../config/source_policy.json', import.meta.url), 'utf8'));
const EXCLUDED = POLICY.excluded.map((e) => e.domain);
const isExcluded = (url) => { try { const h = new URL(url).hostname.replace(/^www\./, ''); return EXCLUDED.some((d) => h === d || h.endsWith('.' + d)); } catch { return false; } };
const FIELD_ALIASES = { lat: ['lat', 'lon', 'location', 'coords'], lon: ['lat', 'lon', 'location', 'coords'], geo_method: ['lat', 'lon', 'location', 'coords'], geo_evidence: ['lat', 'lon', 'location', 'coords'],
  price_min_inr: ['price_text', 'price_value', 'price_min_inr'], price_max_inr: ['price_text', 'price_value', 'price_max_inr'], price_per_sqft: ['price_text', 'price_value', 'price_per_sqft'], price_text: ['price_text', 'price_value'],
  price_basis: ['price_text', 'price_value'], price_observed_on: ['price_text', 'price_value', 'price_observed_on'], status_as_stated: ['status', 'status_as_stated'], expected_completion: ['expected_completion', 'possession_date', 'dates', 'target_date'] };
const PROJECT_DATA = ['developer', 'category', 'rera_number', 'status', 'status_as_stated', 'address', 'locality', 'pin_code', 'launch_date', 'expected_completion', 'possession_date', 'registration_date', 'towers', 'floors', 'total_units',
  'configurations', 'carpet_area_text', 'land_area_text', 'amenities', 'price_min_inr', 'price_max_inr', 'price_per_sqft', 'price_basis', 'price_text', 'price_observed_on', 'website', 'phone', 'email', 'sales_office_address', 'lat', 'lon', 'geo_method', 'geo_evidence'];
export function applyPolicy(raw, removed = null) {
const policyStats = { records_dropped: {}, sources_removed: 0, fields_removed: 0 };
for (let i = raw.length - 1; i >= 0; i--) {
  const o = raw[i]; const src = Array.isArray(o.sources) ? o.sources : [];
  const keep = src.filter((s) => !isExcluded(s?.url || ''));
  if (keep.length === src.length) continue;
  policyStats.sources_removed += src.length - keep.length;
  if (!keep.length) { policyStats.records_dropped[o.record_type] = (policyStats.records_dropped[o.record_type] ?? 0) + 1; removed?.push({ ...o }); raw.splice(i, 1); continue; }
  removed?.push({ ...o }); o.sources = keep;
  if (o.record_type === 'project') {
    const covered = new Set(keep.flatMap((s) => (Array.isArray(s.fields) ? s.fields : [])));
    const devOwn = keep.some((s) => (s.type || '').toLowerCase() === 'developer');
    for (const f of PROJECT_DATA) {
      if (o[f] == null || (Array.isArray(o[f]) && !o[f].length)) continue;
      if (f === 'developer' && devOwn) continue;
      if ((FIELD_ALIASES[f] ?? [f]).some((a) => covered.has(a))) continue;
      o[f] = Array.isArray(o[f]) ? [] : null; policyStats.fields_removed++;
      if (f === 'lat' || f === 'lon') o.geo_method = 'none';
    }
  }
}
return policyStats;
}
