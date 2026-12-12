// Stage 1: read research JSONL → validate → normalise → deduplicate → field-level merge with conflict log.
// Output: data/real/normalized/*.json + report.json. Original values are preserved per field.
import fs from 'node:fs';
import path from 'node:path';
import { cleanStr, normName, normDev, normRera, reraKey, siteOf, parseDate, parseInr, parseNum, parseIntSafe, normConfigs, normStatus, normCategory, normPhone, inRegion, srcRank, hash, similarity } from './lib.mjs';
import { matchLocality } from './localities.mjs';
import { applyPolicy } from './policy.mjs';

const RESEARCH = 'data/real/research';
const OUT = 'data/real/normalized';
fs.mkdirSync(OUT, { recursive: true });
const today = new Date().toISOString().slice(0, 10);

// ---------- read
const raw = []; const bad = [];
for (const f of fs.readdirSync(RESEARCH).filter((f) => f.endsWith('.jsonl')).sort()) {
  const lines = fs.readFileSync(path.join(RESEARCH, f), 'utf8').split('\n');
  lines.forEach((line, i) => {
    const t = line.trim(); if (!t) return;
    try { const o = JSON.parse(t); o.__file = f; o.__line = i + 1; raw.push(o); } catch { bad.push({ file: f, line: i + 1, reason: 'invalid JSON' }); }
  });
}
// ---------- source policy (guard; research files are also rewritten by apply-policy.mjs)
const policyStats = applyPolicy(raw);
console.log('source policy:', JSON.stringify(policyStats));

const validSources = (o) => (Array.isArray(o.sources) ? o.sources : []).filter((s) => s && /^https?:\/\//.test(s.url || '')).map((s) => ({ url: s.url, name: cleanStr(s.name) ?? new URL(s.url).hostname, type: (cleanStr(s.type) || 'other').toLowerCase(), retrieved: cleanStr(s.retrieved) ?? today, fields: Array.isArray(s.fields) ? s.fields : [] }));

// ---------- developers
const devs = new Map();
function devKey(name) { const k = normDev(name); return k || null; }
function touchDeveloper(name, src, extra = {}) {
  const key = devKey(name); if (!key) return null;
  const d = devs.get(key) ?? { key, names: new Map(), website: null, phone: null, email: null, office_address: null, sources: [] };
  d.names.set(cleanStr(name), (d.names.get(cleanStr(name)) ?? 0) + 1 + (extra.official ? 5 : 0));
  for (const f of ['website', 'phone', 'email', 'office_address']) if (!d[f] && cleanStr(extra[f])) d[f] = f === 'phone' ? normPhone(extra[f]) : cleanStr(extra[f]);
  for (const s of src) if (!d.sources.some((x) => x.url === s.url)) d.sources.push(s);
  devs.set(key, d); return key;
}

// ---------- projects: build candidate observations
const PFIELDS = ['name', 'developer', 'category', 'rera_number', 'status', 'address', 'locality', 'pin_code', 'launch_date', 'expected_completion', 'possession_date', 'registration_date',
  'towers', 'floors', 'total_units', 'configurations', 'carpet_area_text', 'land_area_text', 'amenities', 'price_min_inr', 'price_max_inr', 'price_per_sqft', 'price_basis', 'price_text', 'price_observed_on',
  'website', 'phone', 'email', 'sales_office_address', 'coords'];
const candidates = [];
for (const o of raw) {
  const sources = validSources(o);
  if (o.record_type === 'developer') { if (sources.length) touchDeveloper(o.name, sources, { ...o, official: true }); else bad.push({ file: o.__file, line: o.__line, reason: 'developer without sources' }); continue; }
  if (o.record_type !== 'project') continue;
  const name = cleanStr(o.name);
  if (!name || !sources.length) { bad.push({ file: o.__file, line: o.__line, reason: !name ? 'project without name' : 'project without sources' }); continue; }
  const configs = normConfigs(o.configurations);
  const locality = matchLocality(o.locality, o.address, o.sales_office_address, name) ?? cleanStr(o.locality);
  const lat = parseNum(o.lat), lon = parseNum(o.lon);
  const coords = lat != null && lon != null && inRegion(lon, lat) && /map|official/.test(o.geo_method || '') ? { lat, lon, method: o.geo_method, evidence: cleanStr(o.geo_evidence) } : null;
  const v = {
    name, developer: cleanStr(o.developer), category: normCategory(o.category, name, configs), rera_number: normRera(o.rera_number),
    status: normStatus(o.status, o.status_as_stated), address: cleanStr(o.address), locality, pin_code: cleanStr(o.pin_code)?.match(/\b38\d{4}\b/)?.[0] ?? null,
    launch_date: parseDate(o.launch_date), expected_completion: parseDate(o.expected_completion), possession_date: parseDate(o.possession_date), registration_date: parseDate(o.registration_date),
    towers: parseIntSafe(o.towers), floors: parseIntSafe(o.floors), total_units: parseIntSafe(o.total_units), configurations: configs.length ? configs : null,
    carpet_area_text: cleanStr(o.carpet_area_text), land_area_text: cleanStr(o.land_area_text), amenities: Array.isArray(o.amenities) && o.amenities.length ? o.amenities.map(cleanStr).filter(Boolean).slice(0, 25) : null,
    price_min_inr: parseInr(o.price_min_inr), price_max_inr: parseInr(o.price_max_inr), price_per_sqft: parseNum(o.price_per_sqft), price_basis: cleanStr(o.price_basis), price_text: cleanStr(o.price_text),
    price_observed_on: parseDate(o.price_observed_on)?.date ?? null,
    website: cleanStr(o.website), phone: normPhone(o.phone), email: cleanStr(o.email)?.match(/[^\s@]+@[^\s@]+\.[^\s@]+/)?.[0] ?? null, sales_office_address: cleanStr(o.sales_office_address), coords,
  };
  if (v.price_min_inr && v.price_min_inr < 100000) v.price_min_inr = null; // implausible totals (likely a rate) are dropped, not guessed
  if (v.price_max_inr && v.price_max_inr < 100000) v.price_max_inr = null;
  if (v.price_per_sqft && (v.price_per_sqft < 1000 || v.price_per_sqft > 60000)) v.price_per_sqft = null;
  if (v.developer) touchDeveloper(v.developer, sources);
  candidates.push({ v, sources, alt: (o.alt_names || []).map(cleanStr).filter(Boolean), file: o.__file, notes: cleanStr(o.notes) });
}

// ---------- distrust RERA numbers that appear on clearly different projects (developer sites sometimes copy them)
const reraNames = new Map();
for (const c of candidates) if (c.v.rera_number) { const k = reraKey(c.v.rera_number); (reraNames.get(k) ?? reraNames.set(k, []).get(k)).push(c.v.name); }
const ambiguousRera = new Set([...reraNames].filter(([, names]) => names.some((a) => names.some((b) => similarity(a, b) < 0.5))).map(([k]) => k));
for (const c of candidates) if (c.v.rera_number && ambiguousRera.has(reraKey(c.v.rera_number))) {
  c.sharedRera = c.v.rera_number; c.v.rera_number = null;
}

// ---------- dedupe projects: RERA first, then name+developer, then name+locality fuzzy
const groups = [];
const byRera = new Map(); const byNameDev = new Map();
for (const c of candidates) {
  const nk = normName(c.v.name), dk = devKey(c.v.developer) ?? '';
  let g = c.v.rera_number ? byRera.get(reraKey(c.v.rera_number)) : null;
  if (!g) g = byNameDev.get(`${nk}|${dk}`);
  if (!g && !c.v.rera_number) g = groups.find((x) => similarity(x.items[0].v.name, c.v.name) >= 0.8 && (!dk || !x.dk || x.dk === dk) && (!c.v.locality || !x.locality || x.locality === c.v.locality));
  if (!g) { g = { items: [], dk, locality: c.v.locality, reras: new Set() }; groups.push(g); }
  // different RERA numbers on the "same" name = different phases → keep separate unless group has no RERA yet
  if (c.v.rera_number && g.reras.size && !g.reras.has(reraKey(c.v.rera_number))) { g = { items: [], dk, locality: c.v.locality, reras: new Set() }; groups.push(g); }
  g.items.push(c); if (c.v.rera_number) { g.reras.add(reraKey(c.v.rera_number)); byRera.set(reraKey(c.v.rera_number), g); }
  byNameDev.set(`${nk}|${dk}`, g); g.dk ||= dk; g.locality ||= c.v.locality;
}

// ---------- field-level merge
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b) || (typeof a === 'string' && typeof b === 'string' && normName(a) === normName(b)) || (a?.date && b?.date && a.date === b.date);
const projects = [];
for (const g of groups) {
  const field_sources = {}, conflicts = [], original_values = {}, merged = {};
  const items = [...g.items].sort((a, b) => Math.max(...b.sources.map(srcRank)) - Math.max(...a.sources.map(srcRank)));
  for (const f of PFIELDS) {
    const obs = [];
    for (const it of items) {
      const val = it.v[f];
      if (val == null || (Array.isArray(val) && !val.length) || (f === 'status' && val === 'unknown') || (f === 'category' && val === 'other')) continue;
      const src = [...it.sources].sort((a, b) => srcRank(b) - srcRank(a)).find((s) => !s.fields.length || s.fields.includes(f) || (f === 'coords' && s.fields.some((x) => /lat|lon|coord|location/.test(x)))) ?? it.sources[0];
      obs.push({ val, src });
    }
    if (!obs.length) continue;
    obs.sort((a, b) => srcRank(b.src) - srcRank(a.src) || String(b.src.retrieved).localeCompare(String(a.src.retrieved)));
    const chosen = obs[0];
    merged[f] = chosen.val;
    field_sources[f] = { url: chosen.src.url, name: chosen.src.name, type: chosen.src.type, retrieved: chosen.src.retrieved };
    const diff = obs.filter((o) => !same(o.val, chosen.val));
    if (diff.length && !['amenities', 'configurations', 'address', 'name'].includes(f)) conflicts.push({ field: f, chosen: chosen.val, chosen_source: chosen.src.url, others: diff.map((d) => ({ value: d.val, source: d.src.url, type: d.src.type })), reason: 'highest-priority source type, then most recent retrieval' });
    if (f === 'configurations' || f === 'amenities') merged[f] = [...new Set(obs.flatMap((o) => o.val))].slice(0, 30);
    if (obs.some((o) => o.val?.original)) original_values[f] = obs.map((o) => o.val.original).filter(Boolean);
  }
  const shared = [...new Set(g.items.map((i) => i.sharedRera).filter(Boolean))];
  if (shared.length) conflicts.push({ field: 'rera_number', chosen: null, others: shared.map((r) => ({ value: r, type: 'developer page' })), reason: 'the same RERA number is shown on another, differently named project; not trusted until verified on GujRERA' });
  const allSources = []; for (const it of g.items) for (const s of it.sources) if (!allSources.some((x) => x.url === s.url)) allSources.push(s);
  const topType = allSources.map((s) => s.type).sort((a, b) => (srcRank({ type: b }) - srcRank({ type: a })))[0];
  const verification = merged.rera_number && field_sources.rera_number?.type === 'regulator' ? 'officially_verified'
    : ['developer', 'official'].includes(topType) ? 'developer_reported' : ['news', 'research', 'listing', 'directory'].includes(topType) ? 'market_reported' : 'user_submitted';
  const corroborated = new Set(allSources.map((s) => siteOf(s.url))).size;
  const key = merged.rera_number ? `rera:${reraKey(merged.rera_number)}` : `nd:${hash(`${normName(merged.name)}|${g.dk}|${merged.locality ?? ''}`)}`;
  projects.push({
    ingest_key: key, ...merged, developer_key: devKey(merged.developer),
    alt_names: [...new Set([...g.items.flatMap((i) => i.alt), ...g.items.map((i) => i.v.name)].filter((n) => n && n !== merged.name))],
    field_sources, conflicts, original_values, sources: allSources, verification,
    confidence: corroborated >= 2 && merged.rera_number ? 'high' : corroborated >= 2 || merged.rera_number ? 'medium' : 'low',
    independent_sources: corroborated, research_files: [...new Set(g.items.map((i) => i.file))], notes: g.items.map((i) => i.notes).filter(Boolean).join(' | ') || null,
  });
}

// ---------- land
const land = []; const landKeys = new Set();
const AREA = { sqm: 1, sqyd: 0.83612736, sqft: 0.09290304, acre: 4046.8564224, hectare: 10000 };
for (const o of raw.filter((r) => r.record_type === 'land')) {
  const sources = validSources(o); if (!sources.length) { bad.push({ file: o.__file, line: o.__line, reason: 'land without sources' }); continue; }
  const unit = (cleanStr(o.area_unit) || '').toLowerCase().replace(/[^a-z]/g, '').replace('sqmt', 'sqm').replace('sqmeter', 'sqm').replace('squaremetre', 'sqm').replace('squareyard', 'sqyd').replace('sqyard', 'sqyd');
  const areaVal = parseNum(o.area_value);
  const area_sqm = areaVal && AREA[unit] ? areaVal * AREA[unit] : null;
  const price = parseNum(o.price_value);
  const pu = cleanStr(o.price_unit) || '';
  const key = `land:${hash([o.issuer, o.tp_scheme, o.final_plot_no, o.survey_no, o.block_no, o.village, o.title, o.event_date].map((x) => normName(x)).join('|'))}`;
  if (landKeys.has(key)) continue; landKeys.add(key);
  land.push({
    ingest_key: key, title: cleanStr(o.title), issuer: cleanStr(o.issuer), village: cleanStr(o.village), locality: matchLocality(o.locality, o.village, o.title) ?? cleanStr(o.locality),
    tp_scheme: cleanStr(o.tp_scheme), final_plot_no: cleanStr(o.final_plot_no), original_plot_no: cleanStr(o.original_plot_no), survey_no: cleanStr(o.survey_no), block_no: cleanStr(o.block_no),
    area_sqm, area_original: areaVal ? `${areaVal} ${o.area_unit}` : null, land_use: cleanStr(o.land_use) || 'unknown',
    price_value: price, price_unit: pu, price_kind: cleanStr(o.price_kind), status: cleanStr(o.status) || 'unknown', event_date: parseDate(o.event_date)?.date ?? null,
    lat: parseNum(o.lat), lon: parseNum(o.lon), geo_method: cleanStr(o.geo_method), sources, notes: cleanStr(o.notes),
  });
}

// ---------- market observations & infra
const market = []; const mk = new Set();
for (const o of raw.filter((r) => r.record_type === 'market_obs')) {
  const sources = validSources(o); const value = parseNum(o.value), vmin = parseNum(o.value_min), vmax = parseNum(o.value_max);
  if (!sources.length || (value == null && vmin == null && vmax == null) || !cleanStr(o.metric) || !cleanStr(o.period)) { bad.push({ file: o.__file, line: o.__line, reason: 'market_obs incomplete' }); continue; }
  const key = `mkt:${hash([o.geography, o.metric, o.period, o.publisher, value, vmin, vmax].join('|'))}`; if (mk.has(key)) continue; mk.add(key);
  market.push({ ingest_key: key, geography: cleanStr(o.geography) || 'Ahmedabad', locality: matchLocality(o.geography), metric: cleanStr(o.metric), definition: cleanStr(o.definition), value, value_min: vmin, value_max: vmax,
    extra: Object.fromEntries(['change_12m_pct', 'change_6m_pct', 'micro_market'].filter((k) => o[k] != null).map((k) => [k, o[k]])), unit: cleanStr(o.unit) || '', period: cleanStr(o.period),
    period_start: parseDate(o.period)?.date ?? null, publisher: cleanStr(o.publisher), published_on: parseDate(o.published)?.date ?? null, source: sources[0], notes: cleanStr(o.notes) });
}
const infra = []; const ik = new Set();
for (const o of raw.filter((r) => r.record_type === 'infra')) {
  const sources = validSources(o); if (!sources.length || !cleanStr(o.name)) { bad.push({ file: o.__file, line: o.__line, reason: 'infra incomplete' }); continue; }
  const key = `infra:${hash(`${normName(o.name)}|${o.kind}`)}`; if (ik.has(key)) continue; ik.add(key);
  const st = (cleanStr(o.status) || 'unknown').toLowerCase().replace(/[\s-]+/g, '_');
  infra.push({ ingest_key: key, name: cleanStr(o.name), kind: cleanStr(o.kind) || 'other', status: ['proposed', 'approved', 'under_construction', 'operational', 'cancelled'].includes(st) ? st : 'unknown',
    status_as_of: parseDate(o.status_as_of)?.date ?? null, details: cleanStr(o.details), locality: matchLocality(o.locality, o.name), sources });
}

// ---------- developers out
const developers = [...devs.values()].map((d) => {
  const name = [...d.names.entries()].sort((a, b) => b[1] - a[1])[0][0];
  return { ingest_key: `dev:${d.key}`, key: d.key, name, alt_names: [...d.names.keys()].filter((n) => n !== name), website: d.website, phone: d.phone, email: d.email, office_address: d.office_address, sources: d.sources.slice(0, 10) };
});

const write = (f, v) => fs.writeFileSync(path.join(OUT, f), JSON.stringify(v, null, 1));
write('projects.json', projects); write('developers.json', developers); write('land.json', land); write('market.json', market); write('infra.json', infra);
const report = { source_policy: policyStats,
  generated: new Date().toISOString(), raw_records: raw.length, rejected: bad.length, rejected_detail: bad.slice(0, 200),
  projects: projects.length, project_candidates: candidates.length, merged_duplicates: candidates.length - projects.length,
  with_rera: projects.filter((p) => p.rera_number).length, with_coords: projects.filter((p) => p.coords).length, with_price: projects.filter((p) => p.price_min_inr || p.price_per_sqft).length,
  with_locality: projects.filter((p) => p.locality).length, with_conflicts: projects.filter((p) => p.conflicts.length).length, ambiguous_rera_numbers: ambiguousRera.size, multi_source: projects.filter((p) => p.independent_sources >= 2).length,
  developers: developers.length, land: land.length, market_obs: market.length, infra: infra.length,
  by_file: Object.fromEntries([...new Set(raw.map((r) => r.__file))].map((f) => [f, raw.filter((r) => r.__file === f).length])),
};
write('report.json', report);
console.log(JSON.stringify({ ...report, rejected_detail: undefined }, null, 1));
