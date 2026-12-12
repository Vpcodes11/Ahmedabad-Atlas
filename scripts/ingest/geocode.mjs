// Stage 2: geocode normalised projects/land with explicit confidence classes.
//   exact_building      OSM building matched by name
//   project_site        developer-published map pin, Plus Code in published address, or OSM site polygon matched by name
//   approximate_address address string geocoded, within 5 km of the stated locality
//   locality            locality reference point only (never presented as the exact site)
//   unverified          no usable location → not published on the map
// Nominatim: ≤1 req/s, cached in data/real/cache so runs are resumable.
import fs from 'node:fs';
import pg from 'pg';
import { loadEnv } from '../env.mjs';
import { normName, similarity, inRegion } from './lib.mjs';
import { LOCALITIES, slugify } from './localities.mjs';
loadEnv();

const N = 'data/real/normalized';
const CACHE = 'data/real/cache/nominatim.json';
fs.mkdirSync('data/real/cache', { recursive: true });
const cache = fs.existsSync(CACHE) ? JSON.parse(fs.readFileSync(CACHE, 'utf8')) : {};
let lastCall = 0, calls = 0;
const MAX_CALLS = Number(process.env.GEOCODE_MAX_CALLS ?? 3000);
async function nominatim(q, extra = '') {
  const key = q + extra;
  if (key in cache) return cache[key];
  if (calls >= MAX_CALLS) return null;
  const wait = 1100 - (Date.now() - lastCall); if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastCall = Date.now(); calls++;
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&countrycodes=in&viewbox=71.9,23.5,72.95,22.0&bounded=1&q=${encodeURIComponent(q)}${extra}`;
  try {
    const r = await fetch(url, { headers: { 'User-Agent': 'AhmedabadAtlas/0.2 (data pipeline; geocoding project names, cached)' } });
    cache[key] = r.ok ? (await r.json()).map((x) => ({ lat: +x.lat, lon: +x.lon, name: x.name || x.display_name.split(',')[0], display: x.display_name, category: x.category, type: x.type, addresstype: x.addresstype, osm: `${x.osm_type}/${x.osm_id}` })) : [];
  } catch { return null; }
  if (calls % 20 === 0) fs.writeFileSync(CACHE, JSON.stringify(cache));
  return cache[key];
}
const dist = (a, b) => { const R = 6371, dLat = ((b.lat - a.lat) * Math.PI) / 180, dLon = ((b.lon - a.lon) * Math.PI) / 180; const x = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLon / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };

// ---------------- Open Location Code (Plus Codes) — decode full & recover short codes
const OLC = '23456789CFGHJMPQRVWX', RES = [20, 1, 0.05, 0.0025, 0.000125];
function olcDecode(code) {
  const c = code.replace('+', '').toUpperCase(); let lat = -90, lng = -180;
  for (let i = 0; i < Math.min(10, c.length); i += 2) { lat += OLC.indexOf(c[i]) * RES[i / 2]; lng += OLC.indexOf(c[i + 1]) * RES[i / 2]; }
  let latP = RES[4], lngP = RES[4];
  for (let i = 10; i < c.length; i++) { latP /= 5; lngP /= 4; const d = OLC.indexOf(c[i]); lat += Math.floor(d / 4) * latP; lng += (d % 4) * lngP; }
  const pairs = Math.min(10, c.length);
  const latSize = c.length > 10 ? latP : RES[pairs / 2 - 1], lngSize = c.length > 10 ? lngP : RES[pairs / 2 - 1];
  return { lat: lat + latSize / 2, lon: lng + lngSize / 2 };
}
function olcEncode10(lat, lng) {
  lat = Math.min(Math.max(lat, -90), 89.9999999) + 90; lng = ((lng + 180) % 360 + 360) % 360; let s = '';
  for (const r of RES) { const a = Math.floor(lat / r), b = Math.floor(lng / r); s += OLC[a] + OLC[b]; lat -= a * r; lng -= b * r; }
  return s.slice(0, 8) + '+' + s.slice(8);
}
function olcRecover(short, ref) {
  const sep = short.indexOf('+'); const pad = 8 - sep; if (pad <= 0) return olcDecode(short);
  const resolution = Math.pow(20, 2 - pad / 2), half = resolution / 2;
  const p = olcDecode(olcEncode10(ref.lat, ref.lon).slice(0, pad) + short);
  if (ref.lat + half < p.lat && p.lat - resolution >= -90) p.lat -= resolution; else if (ref.lat - half > p.lat && p.lat + resolution <= 90) p.lat += resolution;
  if (ref.lon + half < p.lon) p.lon -= resolution; else if (ref.lon - half > p.lon) p.lon += resolution;
  return p;
}
const PLUS_RE = /\b([23456789CFGHJMPQRVWX]{4,8}\+[23456789CFGHJMPQRVWX]{2,3})\b/i;

// ---------------- localities: DB + discover missing ones via Nominatim
const ownerUrl = process.env.DATABASE_URL_OWNER; const db = new pg.Client({ connectionString: ownerUrl, ssl: /sslmode=require|render\.com|neon\.tech|supabase/.test(ownerUrl ?? '') ? { rejectUnauthorized: false } : undefined }); await db.connect();
const seedSlugs = new Set(Object.keys(JSON.parse(fs.readFileSync('data/raw/nominatim_localities.json', 'utf8'))));
const dbLocs = (await db.query(`SELECT name, slug, ST_X(centroid) lon, ST_Y(centroid) lat, osm_ref, description FROM localities`)).rows;
const loc = new Map(dbLocs.filter((r) => seedSlugs.has(r.slug) || dist({ lat: 23.03, lon: 72.57 }, { lat: +r.lat, lon: +r.lon }) <= 40).map((r) => [r.name.toLowerCase(), { name: r.name, slug: r.slug, lon: +r.lon, lat: +r.lat, existing: true }]));
// localities added by earlier pipeline runs must also ship with the dataset (other databases may not have them yet)
const carried = dbLocs.filter((r) => !seedSlugs.has(r.slug) && dist({ lat: 23.03, lon: 72.57 }, { lat: +r.lat, lon: +r.lon }) <= (r.name === 'Dholera' ? 120 : 40)).map((r) => ({ name: r.name, slug: r.slug, lon: +r.lon, lat: +r.lat, osm: r.osm_ref, category: (r.description?.match(/OSM feature \(([^)]+)\)/) ?? [])[1] ?? 'place', existing: true }));
await db.end();
// named OSM places (suburbs, neighbourhoods, quarters, villages) become reference localities when no existing locality is within 1 km
const osmPlaces = JSON.parse(fs.readFileSync('data/processed/osm_places.geojson', 'utf8')).features;
const osmPlaceLocs = [];
for (const f of osmPlaces) {
  const [lon, lat] = f.geometry.coordinates; const name = f.properties.name.trim();
  if (dist({ lat: 23.03, lon: 72.57 }, { lat, lon }) > 40 || loc.has(name.toLowerCase())) continue;
  if (!['suburb', 'neighbourhood', 'quarter'].includes(f.properties.place) && !/^[A-Z]/.test(name)) continue;
  if ([...loc.values()].some((l) => dist(l, { lat, lon }) < 1 || (similarity(l.name, name) >= 0.8 && dist(l, { lat, lon }) < 4))) continue;
  const l = { name, slug: slugify(name), lon, lat, osm: null, category: `place/${f.properties.place}`, existing: false };
  if ([...loc.values()].some((x) => x.slug === l.slug)) continue;
  loc.set(name.toLowerCase(), l); osmPlaceLocs.push(l);
}
const projects = JSON.parse(fs.readFileSync(`${N}/projects.json`, 'utf8'));
const land = JSON.parse(fs.readFileSync(`${N}/land.json`, 'utf8'));
const wanted = new Set([...projects, ...land].map((p) => p.locality).filter(Boolean));
const newLocalities = [];
for (const name of wanted) {
  if (loc.has(name.toLowerCase())) continue;
  if (!LOCALITIES.some(([n]) => n === name)) continue; // only canonical names get auto-created
  const res = (await nominatim(`${name}, ${name === 'GIFT City' || /Kudasan|Sargasan|Raysan|Randesan|Koba|Bhat|Vavol/.test(name) ? 'Gandhinagar' : 'Ahmedabad'}, Gujarat`)) ?? [];
  const near = (r) => dist({ lat: 23.03, lon: 72.57 }, r) <= (name === 'Dholera' ? 120 : 40); // reject same-named villages elsewhere in Gujarat
  const pick = res.find((r) => near(r) && ['place', 'boundary'].includes(r.category) && similarity(r.name, name) >= 0.5) ?? res.find((r) => near(r) && similarity(r.name, name) >= 0.5);
  if (pick) { const l = { name, slug: slugify(name), lon: pick.lon, lat: pick.lat, osm: pick.osm, category: `${pick.category}/${pick.type}`, existing: false }; loc.set(name.toLowerCase(), l); newLocalities.push(l); }
}

// ---------------- projects
const stats = { exact_building: 0, project_site: 0, approximate_address: 0, locality: 0, unverified: 0, flagged: 0 };
for (const p of projects) {
  const L = p.locality ? loc.get(p.locality.toLowerCase()) : null;
  p.locality_slug = L?.slug ?? null;
  let g = null;
  if (p.coords) {
    g = p.coords.method === 'listing_map'
      ? { lat: p.coords.lat, lon: p.coords.lon, accuracy: 'approximate_address', source: 'listing_map_pin', note: `Map pin from a listing portal (not independently verified)${p.coords.evidence ? ' · ' + p.coords.evidence : ''}` }
      : { lat: p.coords.lat, lon: p.coords.lon, accuracy: 'project_site', source: p.coords.method === 'official_map' ? 'official_map' : 'developer_map_link', note: p.coords.evidence };
  }
  if (!g) {
    const m = `${p.address ?? ''} ${p.sales_office_address ?? ''}`.match(PLUS_RE);
    if (m) {
      const ref = L ?? { lat: 23.03, lon: 72.57 };
      const c = m[1].indexOf('+') === 8 ? olcDecode(m[1]) : olcRecover(m[1], ref);
      if (inRegion(c.lon, c.lat)) g = { lat: +c.lat.toFixed(6), lon: +c.lon.toFixed(6), accuracy: 'project_site', source: 'plus_code_in_published_address', note: `Plus Code ${m[1]} decoded (≈14 m cell)` };
    }
  }
  if (!g && p.name) {
    const res = (await nominatim(`${p.name}${p.locality ? `, ${p.locality}` : ''}`)) ?? [];
    const hit = res.find((r) => similarity(r.name, p.name) >= 0.67 && !['highway', 'place', 'boundary'].includes(r.category) && (L ? dist(L, r) < 8 : (normName(r.name) === normName(p.name) && normName(p.name).split(' ').length >= 2)));
    if (hit) g = { lat: hit.lat, lon: hit.lon, accuracy: hit.category === 'building' ? 'exact_building' : 'project_site', source: 'osm_named_feature', note: `OSM ${hit.osm} "${hit.name}" (${hit.category}/${hit.type})` };
  }
  if (!g && p.address && L && !/^\s*$/.test(p.address)) {
    const street = p.address.replace(PLUS_RE, '').replace(/\b38\d{4}\b/, '').split(',').slice(0, 3).join(',');
    if (street.length > 8) {
      const res = (await nominatim(`${street}, ${p.locality}`)) ?? [];
      const hit = res.find((r) => dist(L, r) < 5 && !['place', 'boundary'].includes(r.category));
      if (hit) g = { lat: hit.lat, lon: hit.lon, accuracy: 'approximate_address', source: 'osm_address_match', note: `Matched "${hit.display.slice(0, 120)}"` };
    }
  }
  if (!g && L) g = { lat: L.lat, lon: L.lon, accuracy: 'locality', source: 'locality_reference_point', note: ['SG Highway', 'SP Ring Road'].includes(L.name) ? `Only the ${L.name} corridor is known — shown at a reference point on the corridor; exact site unknown` : `Placed at the ${L.name} locality reference point — exact site unknown` };
  if (g && L && g.accuracy !== 'locality' && !['SG Highway', 'SP Ring Road'].includes(L.name) && dist(L, g) > 12) { g.note = `${g.note ?? ''} · ⚠ ${dist(L, g).toFixed(1)} km from stated locality ${L.name} — location conflict, shown as approximate`; g.accuracy = 'approximate_address'; (p.conflicts ??= []).push({ field: 'location', chosen: `${g.lat},${g.lon}`, chosen_source: g.source, others: [{ value: L.name, type: 'stated locality' }], reason: 'map pin and stated locality disagree by >12 km; pin kept, precision downgraded' }); stats.flagged++; }
  p.geo = g ?? { accuracy: 'unverified', note: 'No locality or location evidence — not published on the map' };
  stats[p.geo.accuracy]++;
}

// ---------------- land
for (const l of land) {
  const L = l.locality ? loc.get(l.locality.toLowerCase()) : null;
  l.locality_slug = L?.slug ?? null;
  if (l.lat != null && l.lon != null && inRegion(l.lon, l.lat)) l.geo = { lat: l.lat, lon: l.lon, accuracy: 'project_site', source: l.geo_method || 'published_map' };
  else if (L) l.geo = { lat: L.lat, lon: L.lon, accuracy: 'locality', source: 'locality_reference_point' };
  else l.geo = { accuracy: 'unverified' };
}

fs.writeFileSync(CACHE, JSON.stringify(cache));
fs.writeFileSync(`${N}/projects.geo.json`, JSON.stringify(projects, null, 1));
fs.writeFileSync(`${N}/land.geo.json`, JSON.stringify(land, null, 1));
fs.writeFileSync(`${N}/localities.new.json`, JSON.stringify([...carried.filter((c) => !newLocalities.some((n) => n.slug === c.slug)), ...newLocalities, ...osmPlaceLocs.filter((o) => !carried.some((c) => c.slug === o.slug))], null, 1));
console.log({ projects: projects.length, ...stats, new_localities: newLocalities.map((l) => l.name), osm_place_localities: osmPlaceLocs.length, nominatim_calls: calls });
