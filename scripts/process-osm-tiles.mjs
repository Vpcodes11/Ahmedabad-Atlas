// Decodes cached OpenFreeMap z14 tiles into processed GeoJSON (data/processed/*.geojson).
// Source: © OpenStreetMap contributors (ODbL 1.0) via OpenFreeMap / OpenMapTiles schema.
import fs from 'node:fs';
import Pbf from 'pbf';
import { VectorTile } from '@mapbox/vector-tile';

const POI_MAP = {
  'hospital:hospital': 'hospital', 'hospital:clinic': 'clinic',
  'school:school': 'school', 'school:kindergarten': 'school',
  'college:college': 'university', 'college:university': 'university',
  'shop:mall': 'shopping', 'shop:department_store': 'shopping',
  'restaurant:restaurant': 'restaurant', 'lodging:hotel': 'hotel', 'bank:bank': 'bank',
  'railway:subway': 'metro_station', 'railway:station': 'railway_station', 'railway:halt': 'railway_station',
  'bus:bus_station': 'bus_station', 'park:park': 'park', 'sports_centre:sports_centre': 'sports',
  'stadium:stadium': 'sports', 'office:it': 'workplace', 'office:company': 'workplace',
};

const files = fs.readdirSync('data/raw/tiles').filter((f) => f.endsWith('.pbf'));
const pois = new Map();
const lines = { metro: [], rail: [], highway: [], flyover: [], busway: [], road_construction: [] };
const cells = new Map(); // ~0.005° grid of mapped buildings
const airports = new Map();
const places = new Map(); // named suburbs / neighbourhoods / quarters / villages

function ringAreaTile(ring) { let a = 0; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) a += (ring[j].x + ring[i].x) * (ring[j].y - ring[i].y); return Math.abs(a / 2); }

for (const f of files) {
  const [z, x, y] = f.replace('.pbf', '').split('_').map(Number);
  const t = new VectorTile(new Pbf(fs.readFileSync('data/raw/tiles/' + f)));
  const poi = t.layers.poi;
  if (poi) for (let i = 0; i < poi.length; i++) {
    const ft = poi.feature(i); const p = ft.properties;
    const cat = POI_MAP[`${p.class}:${p.subclass}`];
    const name = p['name:en'] || p.name || p['name:latin'];
    if (!cat || !name) continue;
    const g = ft.toGeoJSON(x, y, z).geometry; if (g.type !== 'Point') continue;
    const key = ft.id ? `${ft.id}` : `${name}:${g.coordinates.map((c) => c.toFixed(4)).join(',')}`;
    if (!pois.has(key)) pois.set(key, { type: 'Feature', geometry: g, properties: { category: cat, subcategory: p.subclass, name, osm_ref: ft.id ? `omt:${ft.id}` : null } });
  }
  const pl = t.layers.place;
  if (pl) for (let i = 0; i < pl.length; i++) {
    const ft = pl.feature(i); const p = ft.properties;
    if (!['suburb', 'neighbourhood', 'quarter', 'village', 'hamlet', 'town'].includes(p.class)) continue;
    const name = p['name:en'] || p['name:latin'] || p.name; if (!name) continue;
    const g = ft.toGeoJSON(x, y, z).geometry; if (g.type !== 'Point') continue;
    const key = ft.id ?? `${name}:${p.class}`;
    if (!places.has(key)) places.set(key, { type: 'Feature', geometry: g, properties: { name, name_local: p.name && p.name !== name ? p.name : null, place: p.class } });
  }
  const tr = t.layers.transportation;
  if (tr) for (let i = 0; i < tr.length; i++) {
    const ft = tr.feature(i); const p = ft.properties; let k = null;
    if (p.class === 'transit' && p.subclass === 'subway') k = 'metro';
    else if (p.class === 'rail' && p.subclass === 'rail') k = 'rail';
    else if (p.class === 'busway') k = 'busway';
    else if (/_construction$/.test(p.class) && ['motorway_construction', 'trunk_construction', 'primary_construction', 'secondary_construction'].includes(p.class)) k = 'road_construction';
    else if (['motorway', 'trunk'].includes(p.class)) k = p.brunnel === 'bridge' ? 'flyover' : 'highway';
    else if (['primary', 'secondary'].includes(p.class) && p.brunnel === 'bridge') k = 'flyover';
    if (!k) continue;
    const g = ft.toGeoJSON(x, y, z).geometry;
    lines[k].push({ type: 'Feature', geometry: g, properties: { cls: p.class, brunnel: p.brunnel || null, level: p.level ?? null } });
  }
  const b = t.layers.building;
  if (b) {
    const ext = b.extent;
    const n = 2 ** z;
    const mPerUnit = (40075016.686 * Math.cos((23.03 * Math.PI) / 180)) / n / ext; // metres per tile unit at Ahmedabad latitude
    for (let i = 0; i < b.length; i++) {
      const ft = b.feature(i); const rings = ft.loadGeometry();
      const r0 = rings[0]; if (!r0?.length) continue;
      const cx = r0.reduce((s, p) => s + p.x, 0) / r0.length, cy = r0.reduce((s, p) => s + p.y, 0) / r0.length;
      if (cx < 0 || cy < 0 || cx >= ext || cy >= ext) continue; // count each building once (owning tile)
      const lon = ((x + cx / ext) / n) * 360 - 180;
      const lat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * (y + cy / ext)) / n))) * 180) / Math.PI;
      const gx = Math.floor(lon / 0.005), gy = Math.floor(lat / 0.005), key = `${gx}_${gy}`;
      const area = ringAreaTile(r0) * mPerUnit * mPerUnit;
      const h = Number(ft.properties.render_height) || 0;
      const c = cells.get(key) || { gx, gy, count: 0, area: 0, hsum: 0, hmax: 0, tall: 0 };
      c.count++; c.area += area; c.hsum += h; c.hmax = Math.max(c.hmax, h); if (h >= 20) c.tall++;
      cells.set(key, c);
    }
  }
  const al = t.layers.aerodrome_label;
  if (al) for (let i = 0; i < al.length; i++) {
    const ft = al.feature(i); const p = ft.properties; const g = ft.toGeoJSON(x, y, z).geometry;
    airports.set(p.name, { type: 'Feature', geometry: g, properties: { name: p['name:en'] || p.name, iata: p.iata || null, icao: p.icao || null } });
  }
}

fs.mkdirSync('data/processed', { recursive: true });
const fc = (features) => ({ type: 'FeatureCollection', features });
fs.writeFileSync('data/processed/osm_pois.geojson', JSON.stringify(fc([...pois.values()])));
for (const [k, v] of Object.entries(lines)) fs.writeFileSync(`data/processed/osm_lines_${k}.geojson`, JSON.stringify(fc(v)));
fs.writeFileSync('data/processed/osm_places.geojson', JSON.stringify(fc([...places.values()])));
fs.writeFileSync('data/processed/osm_airports.geojson', JSON.stringify(fc([...airports.values()])));
const cellFeatures = [...cells.values()].map((c) => {
  const x0 = c.gx * 0.005, y0 = c.gy * 0.005;
  return { type: 'Feature', geometry: { type: 'Polygon', coordinates: [[[x0, y0], [x0 + 0.005, y0], [x0 + 0.005, y0 + 0.005], [x0, y0 + 0.005], [x0, y0]]] },
    properties: { building_count: c.count, footprint_sqm: Math.round(c.area), mean_render_height_m: +(c.hsum / c.count).toFixed(1), max_render_height_m: c.hmax, tall_count: c.tall } };
});
fs.writeFileSync('data/processed/osm_building_cells.geojson', JSON.stringify(fc(cellFeatures)));
const cnt = {}; for (const p of pois.values()) cnt[p.properties.category] = (cnt[p.properties.category] || 0) + 1;
console.log('pois', pois.size, cnt);
console.log('lines', Object.fromEntries(Object.entries(lines).map(([k, v]) => [k, v.length])));
console.log('building cells', cellFeatures.length, 'buildings', [...cells.values()].reduce((s, c) => s + c.count, 0), 'airports', [...airports.keys()]);
