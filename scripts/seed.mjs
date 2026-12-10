// Seeds the database from cached, source-attributed raw files + an isolated DEMO dataset.
//   node scripts/seed.mjs            -> real reference data + demo data
//   node scripts/seed.mjs --no-demo  -> real reference data only
// Safe to re-run: reference tables are truncated and reloaded; users are upserted.
import fs from 'node:fs';
import pg from 'pg';
import bcrypt from 'bcryptjs';
import { loadEnv } from './env.mjs';
loadEnv();
const WITH_DEMO = !process.argv.includes('--no-demo');
const db = new pg.Client({ connectionString: process.env.DATABASE_URL_OWNER, ssl: /sslmode=require|render\.com|neon\.tech|supabase/.test(process.env.DATABASE_URL_OWNER ?? '') ? { rejectUnauthorized: false } : undefined });
await db.connect();
const q = (s, p) => db.query(s, p);
const readJSON = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const TODAY = '2026-12-10';

await q('BEGIN');
await q(`TRUNCATE analytics_cells, pois, infrastructure, price_observations, inventory_observations, transaction_observations,
  project_status_history, units, floors, towers, documents, land_listings, land_parcels, projects, developers,
  localities, admin_boundaries, verification_records, record_versions, submissions, import_batches, saved_items, collections, map_views,
  cities, data_sources RESTART IDENTITY CASCADE`);

// ---------------------------------------------------------------- sources register
const SOURCES = [
  ['osm', 'OpenStreetMap contributors', 'OpenStreetMap (via OpenFreeMap vector tiles, OpenMapTiles schema)', 'https://www.openstreetmap.org/copyright', 'ODbL 1.0', '© OpenStreetMap contributors', 'vector_tiles', 'active', 'Community-mapped. Building coverage in Ahmedabad is incomplete; render heights default to estimates when height/levels are not tagged.'],
  ['openfreemap', 'OpenFreeMap', 'OpenFreeMap hosted vector tiles & styles', 'https://openfreemap.org', 'Tiles: ODbL (data) / styles: BSD-3 (OpenMapTiles) ', 'OpenFreeMap © OpenMapTiles Data from OpenStreetMap', 'vector_tiles', 'active', 'Free, no API key. Can be self-hosted for production.'],
  ['nominatim', 'OpenStreetMap Foundation', 'Nominatim geocoder (one-off seed lookups, cached)', 'https://operations.osmfoundation.org/policies/nominatim/', 'ODbL 1.0', '© OpenStreetMap contributors', 'api', 'active', 'Max 1 request/second, no bulk geocoding; results cached in data/raw.'],
  ['datameet_wards', 'DataMeet India community', 'Ahmedabad Municipal Spatial Data — Wards.geojson', 'https://github.com/datameet/Municipal_Spatial_Data/tree/master/Ahmedabad', 'CC BY-SA 2.5 India', 'Ahmedabad Municipal Spatial Data by DataMeet India community', 'open_download', 'active', 'Community digitisation of an Ahmedabad Municipal Corporation web map. Vintage not stated; may predate later AMC boundary expansions. Not an official AMC release.'],
  ['eox_s2', 'EOX IT Services GmbH', 'Sentinel-2 cloudless 2016 (s2cloudless)', 'https://s2maps.eu', 'CC BY 4.0', 'Sentinel-2 cloudless – https://s2maps.eu by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016)', 'open_download', 'active', '~10 m resolution. Later vintages are CC BY-NC-SA (non-commercial) and are not used.'],
  ['aws_terrain', 'Mapzen / AWS Open Data', 'Terrain Tiles (terrarium encoding)', 'https://registry.opendata.aws/terrain-tiles/', 'Various open (SRTM etc.)', 'Terrain Tiles: Mapzen, AWS Open Data; SRTM (NASA)', 'open_download', 'active', 'Ahmedabad is flat; terrain exaggeration is subtle.'],
  ['gujrera', 'Gujarat Real Estate Regulatory Authority', 'GujRERA project registrations', 'https://gujrera.gujarat.gov.in', 'Government of Gujarat terms', 'Gujarat RERA', 'manual_import', 'manual', 'Portal not reachable from build environment; no public API verified. Use authorised manual CSV import (public/templates/projects_template.csv).'],
  ['amc', 'Ahmedabad Municipal Corporation', 'AMC open data / ward & zone boundaries', 'https://ahmedabadcity.gov.in', 'Government terms', 'Ahmedabad Municipal Corporation', 'unavailable', 'unavailable', 'Official ward/zone GIS not obtainable from build environment. Import via admin Geo upload when obtained.'],
  ['auda', 'Ahmedabad Urban Development Authority', 'AUDA development plan, TP schemes, AUDA limits', 'https://www.auda.org.in', 'Government terms', 'AUDA', 'manual_import', 'manual', 'DP/TP maps are published as documents/PDF maps, not as a GIS API. Digitise or obtain GIS files and import via Geo upload.'],
  ['anyror', 'Revenue Department, Government of Gujarat', 'AnyROR land records (7/12, 8A)', 'https://anyror.gujarat.gov.in', 'Government terms; CAPTCHA protected', 'Revenue Dept., Gujarat', 'unavailable', 'unavailable', 'CAPTCHA-protected; not automated by design. Land ownership/title must be verified manually from certified documents.'],
  ['gmrc', 'Gujarat Metro Rail Corporation', 'Metro corridors and station status', 'https://www.gujaratmetrorail.com', 'Government terms', 'GMRC', 'manual_import', 'manual', 'Official status updates to be entered by editors; geometry currently from OSM.'],
  ['igr_gujarat', 'Inspector General of Registration, Gujarat (Garvi)', 'Registered sale transactions', 'https://garvi.gujarat.gov.in', 'Government terms', 'IGR Gujarat', 'unavailable', 'unavailable', 'No bulk/API access verified. Registered transaction layer shows "unavailable" until licensed data is imported.'],
  ['platform_editorial', 'Ahmedabad Atlas', 'Platform editorial classification', null, 'n/a', 'Ahmedabad Atlas', 'editorial', 'active', 'Coarse classifications made by the platform (e.g. jurisdiction notes). Treated as Estimated.'],
  ['demo', 'Ahmedabad Atlas', 'SYNTHETIC DEMO DATA — not real', null, 'n/a', 'Synthetic demonstration records', 'editorial', 'active', 'Generated for development/testing only. Every demo record is flagged is_demo=true and labelled DEMO in the UI.'],
];
const SRC = {};
for (const s of SOURCES) {
  const r = await q(`INSERT INTO data_sources(code,organization,name,url,license,attribution,access_method,status,terms_notes,last_checked)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`, [...s, TODAY]);
  SRC[s[0]] = r.rows[0].id;
}

// ---------------------------------------------------------------- city
const city = (await q(`INSERT INTO cities(slug,name,state,center,default_zoom,bbox) VALUES
  ('ahmedabad','Ahmedabad','Gujarat',ST_SetSRID(ST_MakePoint(72.5714,23.0225),4326),11,
   ST_MakeEnvelope(72.25,22.2,72.85,23.35,4326)) RETURNING id`)).rows[0].id;

// ---------------------------------------------------------------- wards (DataMeet)
const wards = readJSON('data/raw/datameet/Wards.geojson');
for (const f of wards.features) {
  const m = String(f.properties.Name || '').match(/^(\d+)\s+(.*)$/);
  await q(`INSERT INTO admin_boundaries(city_id,kind,code,name,jurisdiction,geom,properties,source_id,source_url,retrieved_on,verification,confidence,notes)
    VALUES ($1,'ward',$2,$3,'Ahmedabad Municipal Corporation',
      ST_Multi(ST_CollectionExtract(ST_MakeValid(ST_Force2D(ST_SetSRID(ST_GeomFromGeoJSON($4),4326))),3)),$5,$6,$7,$8,'user_submitted','medium',
      'Community digitisation of an AMC web map (DataMeet). Vintage unknown; verify against current AMC delimitation.')`,
    [city, m ? m[1] : null, m ? m[2] : f.properties.Name, JSON.stringify(f.geometry), JSON.stringify(f.properties), SRC.datameet_wards,
     'https://github.com/datameet/Municipal_Spatial_Data/blob/master/Ahmedabad/Wards.geojson', TODAY]);
}
await q(`INSERT INTO admin_boundaries(city_id,kind,name,jurisdiction,geom,source_id,retrieved_on,verification,confidence,notes)
  SELECT $1,'municipal_limit','AMC limits (derived from ward union)','Ahmedabad Municipal Corporation',
    ST_Multi(ST_Union(ST_Buffer(geom::geography,1)::geometry)),$2,$3,'estimated','low',
    'Dissolved union of DataMeet ward polygons. Approximation only; may not reflect current AMC limits.'
  FROM admin_boundaries WHERE kind='ward'`, [city, SRC.datameet_wards, TODAY]);

// ---------------------------------------------------------------- localities (Nominatim)
const nom = readJSON('data/raw/nominatim_localities.json');
const GOOD = new Set(['place', 'boundary']);
const SPECIAL = {
  gandhinagar: ['gandhinagar_city', 'Separate city — Gandhinagar Municipal Corporation / GUDA area, not Ahmedabad municipal territory.'],
  'gift-city': ['gift_city', 'GIFT City (Gandhinagar district) — separate planned city / SEZ administration, not Ahmedabad municipal territory.'],
  dholera: ['dholera_sir', 'Dholera Special Investment Region, ~100 km from Ahmedabad — separate regional authority, not Ahmedabad municipal territory.'],
  sanand: ['separate_town', 'Sanand — separate town/taluka in Ahmedabad district, not AMC territory.'],
};
for (const [slug, rec] of Object.entries(nom)) {
  const all = [...(rec.settlement_results || []), ...rec.results];
  const base = rec.query.split(',')[0].toLowerCase();
  const sameName = (r) => r.display_name.toLowerCase().startsWith(base);
  let pick = rec.kind === 'corridor' ? rec.results.find((r) => r.category === 'highway') : all.find((r) => GOOD.has(r.category) && sameName(r));
  let quality = 'place';
  if (!pick) { pick = rec.results[0]; quality = 'reference'; }
  if (!pick) { console.log('no result for', slug); continue; }
  const name = rec.query.split(',')[0].replace('Sarkhej - Gandhinagar Highway', 'SG Highway').replace('Sardar Patel Ring Road', 'SP Ring Road').replace('Vaishno Devi Circle', 'Vaishnodevi Circle');
  const polygonal = ['Polygon', 'MultiPolygon'].includes(pick.geojson?.type) && quality === 'place';
  const conf = quality === 'place' ? 'medium' : 'low';
  const note = quality === 'reference'
    ? `No OSM place node found. Reference point is the OSM feature "${pick.display_name.split(',')[0]}" (${pick.category}/${pick.type}); estimated.`
    : null;
  await q(`INSERT INTO localities(city_id,slug,name,kind,description,centroid,boundary,boundary_kind,osm_ref,source_id,source_url,retrieved_on,verification,confidence)
    VALUES ($1,$2,$3,$4,$5,ST_SetSRID(ST_MakePoint($6,$7),4326),
      CASE WHEN $8::text IS NULL THEN NULL ELSE ST_Multi(ST_CollectionExtract(ST_MakeValid(ST_SetSRID(ST_GeomFromGeoJSON($8),4326)),3)) END,
      $9,$10,$11,$12,$13,$14,$15)`,
    [city, slug, name, rec.kind, note, +pick.lon, +pick.lat, polygonal ? JSON.stringify(pick.geojson) : null, polygonal ? 'osm' : 'none',
     `${pick.osm_type}/${pick.osm_id}`, SRC.nominatim, `https://www.openstreetmap.org/${pick.osm_type}/${pick.osm_id}`, rec.retrieved_at.slice(0, 10),
     quality === 'place' ? 'user_submitted' : 'estimated', conf]);
  if (rec.kind === 'corridor' && pick.geojson && /LineString/.test(pick.geojson.type)) {
    // corridor geometry is assembled from OSM road segments later
  }
}
// jurisdiction classification
await q(`UPDATE localities l SET jurisdiction='amc_ward_dataset',
  jurisdiction_note='Falls inside the DataMeet AMC ward polygons (dataset vintage unknown).'
  FROM admin_boundaries b WHERE b.kind='municipal_limit' AND ST_Intersects(b.geom, l.centroid)`);
for (const [slug, [j, note]] of Object.entries(SPECIAL)) await q('UPDATE localities SET jurisdiction=$2, jurisdiction_note=$3 WHERE slug=$1', [slug, j, note]);
await q(`UPDATE localities SET jurisdiction='outside_mapped_amc', jurisdiction_note='Outside the mapped AMC ward polygons. Likely within the AUDA planning area or a village panchayat, but AUDA boundary data is unavailable — verify locally. (The ward dataset may predate later AMC boundary expansions.)'
  WHERE jurisdiction='unknown'`);
await q(`UPDATE localities SET kind='corridor', jurisdiction='corridor', jurisdiction_note='Road corridor crossing several jurisdictions.' WHERE slug IN ('sg-highway','sp-ring-road','sindhu-bhavan-road')`);

// ---------------------------------------------------------------- OSM infrastructure + POIs
const osmMeta = [city, SRC.osm, 'https://www.openstreetmap.org', TODAY];
const LINE_KINDS = {
  metro: ['metro_line', 'Metro rail (as mapped in OSM)', 'unknown', 'Present in OSM. Operational status not independently verified — confirm with GMRC.'],
  rail: ['railway_line', 'Indian Railways lines (OSM)', 'operational', 'OSM railway=rail.'],
  highway: ['highway', 'Motorways & trunk roads (OSM)', 'operational', 'OSM highway=motorway/trunk incl. NH/SH and SP Ring Road where tagged.'],
  flyover: ['flyover', 'Flyovers & road bridges (OSM)', 'operational', 'OSM bridge=yes on motorway/trunk/primary/secondary roads.'],
  busway: ['brts_corridor', 'BRTS busways (OSM)', 'operational', 'OSM highway=busway (Janmarg BRTS).'],
  road_construction: ['road_under_construction', 'Major roads under construction (OSM)', 'under_construction', 'OSM highway=construction. Status per OSM only.'],
};
for (const [k, [kind, name, status, note]] of Object.entries(LINE_KINDS)) {
  const fc = readJSON(`data/processed/osm_lines_${k}.geojson`);
  if (!fc.features.length) continue;
  await q(`INSERT INTO infrastructure(city_id,kind,name,status,geom,properties,source_id,source_url,retrieved_on,verification,confidence)
    SELECT $1,$5,$6,$7, ST_Multi(ST_LineMerge(ST_Union(ST_SetSRID(ST_GeomFromGeoJSON(f->>'geometry'),4326)))), jsonb_build_object('note',$8::text,'segments',count(*)),
      $2,$3,$4,'user_submitted','medium'
    FROM jsonb_array_elements($9::jsonb) f`, [...osmMeta, kind, name, status, note, JSON.stringify(fc.features.map((f) => ({ geometry: JSON.stringify(f.geometry) })))]);
}
const airports = readJSON('data/processed/osm_airports.geojson');
for (const f of airports.features)
  await q(`INSERT INTO infrastructure(city_id,kind,name,status,geom,properties,source_id,source_url,retrieved_on,verification,confidence)
    VALUES ($1,'airport',$5,'operational',ST_SetSRID(ST_GeomFromGeoJSON($6),4326),$7,$2,$3,$4,'user_submitted','high')`,
    [...osmMeta, f.properties.name, JSON.stringify(f.geometry), JSON.stringify(f.properties)]);

const poisFC = readJSON('data/processed/osm_pois.geojson');
for (const f of poisFC.features) {
  const p = f.properties;
  await q(`INSERT INTO pois(city_id,category,subcategory,name,geom,osm_ref,source_id,retrieved_on,verification,confidence)
    VALUES ($1,$2,$3,$4,ST_SetSRID(ST_MakePoint($5,$6),4326),$7,$8,$9,'user_submitted','medium')`,
    [city, p.category, p.subcategory, p.name, f.geometry.coordinates[0], f.geometry.coordinates[1], p.osm_ref, SRC.osm, TODAY]);
}
// Metro stations also become infrastructure points (status unknown until verified with GMRC)
await q(`INSERT INTO infrastructure(city_id,kind,name,status,geom,properties,source_id,source_url,retrieved_on,verification,confidence)
  SELECT city_id,'metro_station',name,'unknown',geom,jsonb_build_object('note','Station mapped in OSM; operational status not independently verified.'),source_id,'https://www.openstreetmap.org',retrieved_on,'user_submitted','medium'
  FROM pois WHERE category='metro_station'`);
await q(`INSERT INTO infrastructure(city_id,kind,name,status,geom,properties,source_id,source_url,retrieved_on,verification,confidence)
  SELECT city_id,'railway_station',name,'operational',geom,'{}',source_id,'https://www.openstreetmap.org',retrieved_on,'user_submitted','medium'
  FROM pois WHERE category='railway_station'`);

const cells = readJSON('data/processed/osm_building_cells.geojson');
for (const f of cells.features)
  await q(`INSERT INTO analytics_cells(city_id,layer,cell,value,props,source_id,retrieved_on,verification)
    VALUES ($1,'osm_building_coverage',ST_SetSRID(ST_GeomFromGeoJSON($2),4326),$3,$4,$5,$6,'user_submitted')`,
    [city, JSON.stringify(f.geometry), f.properties.building_count, JSON.stringify(f.properties), SRC.osm, TODAY]);

// ---------------------------------------------------------------- users
let adminPw = process.env.SEED_ADMIN_PASSWORD;
if (!adminPw) { adminPw = (await import('node:crypto')).randomBytes(12).toString('base64url'); console.log(`\n*** No SEED_ADMIN_PASSWORD set. Generated admin password: ${adminPw} (change it after login) ***\n`); }
const hash = await bcrypt.hash(adminPw, 12);
await q(`INSERT INTO users(email,name,password_hash,role) VALUES ($1,'Super Administrator',$2,'super_admin')
  ON CONFLICT (email) DO UPDATE SET password_hash=EXCLUDED.password_hash, role='super_admin'`, [process.env.SEED_ADMIN_EMAIL || 'admin@example.com', hash]);

// ---------------------------------------------------------------- DEMO data (isolated, flagged)
if (WITH_DEMO) {
  let s = 20261210; const rnd = () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
  const pickR = (a) => a[Math.floor(rnd() * a.length)];
  const devs = [];
  for (const [i, n] of ['Sample developer A', 'Sample developer B', 'Sample developer C', 'Sample developer D'].entries()) {
    const r = await q(`INSERT INTO developers(slug,name,website,description,is_demo,source_id,verification,confidence)
      VALUES ($1,$2,NULL,'Synthetic developer used for interface testing. Not a real company.',true,$3,'estimated','low') RETURNING id`,
      [`demo-developer-${i + 1}`, n, SRC.demo]);
    devs.push(r.rows[0].id);
  }
  const locs = (await q(`SELECT id, slug, ST_X(centroid) x, ST_Y(centroid) y FROM localities WHERE slug IN
    ('shela','south-bopal','bopal','gota','thaltej','bodakdev','prahlad-nagar','makarba','chandkheda','motera','vastral','nikol','science-city','jagatpur','satellite','naranpura','maninagar','gift-city','sanand','ambli','shilaj','tragad','zundal','vaishnodevi-circle')`)).rows;
  const statuses = ['completed', 'under_construction', 'under_construction', 'upcoming', 'completed', 'delayed'];
  const cats = ['residential', 'residential', 'residential', 'commercial', 'mixed_use', 'plotted'];
  const configs = [['2 BHK', '3 BHK'], ['3 BHK', '4 BHK'], ['1 BHK', '2 BHK'], ['4 BHK', '5 BHK']];
  let n = 0;
  for (const L of locs) {
    const count = 1 + Math.floor(rnd() * 2);
    for (let k = 0; k < count; k++) {
      n++;
      const cat = pickR(cats), st = pickR(statuses);
      const lon = L.x + (rnd() - 0.5) * 0.02, lat = L.y + (rnd() - 0.5) * 0.02;
      const towers = cat === 'plotted' ? 0 : 1 + Math.floor(rnd() * 5);
      const floors = cat === 'plotted' ? 0 : 4 + Math.floor(rnd() * 20);
      const units = cat === 'plotted' ? 40 + Math.floor(rnd() * 120) : towers * floors * (2 + Math.floor(rnd() * 3));
      const launch = new Date(2016 + Math.floor(rnd() * 10), Math.floor(rnd() * 12), 1);
      const exp = new Date(launch.getFullYear() + 3 + Math.floor(rnd() * 2), launch.getMonth(), 1);
      const d = 0.0011 + rnd() * 0.0012;
      const fp = `MULTIPOLYGON(((${lon - d} ${lat - d * 0.8},${lon + d} ${lat - d * 0.8},${lon + d} ${lat + d * 0.8},${lon - d} ${lat + d * 0.8},${lon - d} ${lat - d * 0.8})))`;
      const name = `Sample ${cat === 'commercial' ? 'office project' : cat === 'plotted' ? 'plotted layout' : cat === 'mixed_use' ? 'mixed-use project' : 'residential project'} · ${L.slug.replace(/-/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase())} ${n}`;
      const pr = await q(`INSERT INTO projects(city_id,slug,name,developer_id,category,status,address,locality_id,geom,footprint,rera_number,rera_status,
          launch_date,expected_completion,actual_completion,land_area_sqm,towers_count,floors_max,total_units,residential_units,commercial_units,
          configurations,amenities,parking,description,is_demo,source_id,verification,confidence,phone,email)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,ST_SetSRID(ST_MakePoint($9,$10),4326),ST_GeomFromText($11,4326),$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,true,$27,'estimated','low',NULL,NULL)
        RETURNING id`,
        [city, `demo-project-${n}`, name, pickR(devs), cat, st, `Synthetic address near ${L.slug.replace(/-/g, ' ')}`, L.id, lon, lat, fp,
         `DEMO-RERA-${String(n).padStart(4, '0')}`, 'Demo — not a real registration',
         launch.toISOString().slice(0, 10), exp.toISOString().slice(0, 10), st === 'completed' ? exp.toISOString().slice(0, 10) : null,
         Math.round(4000 + rnd() * 40000), towers, floors, units,
         cat === 'commercial' ? 0 : units, cat === 'commercial' ? units : cat === 'mixed_use' ? Math.round(units * 0.2) : 0,
         cat === 'commercial' ? ['Office', 'Showroom'] : cat === 'plotted' ? ['Plot'] : pickR(configs),
         ['Clubhouse', 'Gym', 'Garden', 'Security', 'Power backup'].filter(() => rnd() > 0.4), 'Demo value',
         'Synthetic project generated for interface testing. Not a real development; all numbers are fabricated for demonstration.', SRC.demo]);
      const pid = pr.rows[0].id;
      for (let t = 0; t < towers; t++) {
        const tx = lon - d * 0.6 + (t % 3) * d * 0.6, ty = lat - d * 0.4 + Math.floor(t / 3) * d * 0.8, w = d * 0.22;
        await q(`INSERT INTO towers(project_id,name,floors,height_m,height_kind,footprint,status,verification)
          VALUES ($1,$2,$3,$4,'estimated',ST_GeomFromText($5,4326),$6,'estimated')`,
          [pid, `Tower ${String.fromCharCode(65 + t)}`, floors, floors * 3.2, `POLYGON((${tx - w} ${ty - w},${tx + w} ${ty - w},${tx + w} ${ty + w},${tx - w} ${ty + w},${tx - w} ${ty - w}))`, st]);
      }
      await q(`INSERT INTO project_status_history(project_id,status,observed_on,note,source_id,verification) VALUES ($1,'upcoming',$2,'Demo launch',$3,'estimated'),($1,$4,$5,'Demo status',$3,'estimated')`,
        [pid, launch.toISOString().slice(0, 10), SRC.demo, st, TODAY]);
      // inventory history (developer-reported, demo)
      let booked = 0;
      for (let yr = launch.getFullYear(); yr <= 2026; yr++) {
        booked = Math.min(units, booked + Math.round(units * (0.08 + rnd() * 0.18)));
        await q(`INSERT INTO inventory_observations(project_id,observed_on,inventory_kind,total_units,booked_units,available_units,source_id,verification,confidence,is_demo)
          VALUES ($1,$2,'developer_reported_bookings',$3,$4,$5,$6,'estimated','low',true)`, [pid, `${yr}-06-30`, units, booked, units - booked, SRC.demo]);
      }
      // asking price history on an explicit area basis (demo)
      const basis = rnd() > 0.5 ? 'carpet' : 'super_builtup';
      let rate = (cat === 'commercial' ? 6500 : 3800) + rnd() * 3000;
      for (let yr = launch.getFullYear(); yr <= 2026; yr++) {
        rate *= 1 + (rnd() * 0.09);
        await q(`INSERT INTO price_observations(subject_type,subject_id,geom,observed_on,price_kind,rate,rate_unit,area_basis,amount_min,amount_max,source_id,verification,confidence,is_demo)
          VALUES ('project',$1,ST_SetSRID(ST_MakePoint($2,$3),4326),$4,'asking',$5,'per_sqft',$6,$7,$8,$9,'estimated','low',true)`,
          [pid, lon, lat, `${yr}-03-31`, Math.round(rate), basis, Math.round(rate * 900), Math.round(rate * 2200), SRC.demo]);
      }
      if (cat !== 'commercial') await q(`INSERT INTO price_observations(subject_type,subject_id,geom,observed_on,price_kind,amount_min,amount_max,rate_unit,area_basis,source_id,verification,confidence,is_demo)
        VALUES ('project',$1,ST_SetSRID(ST_MakePoint($2,$3),4326),$4,'rental',$5,$6,'per_month','unknown',$7,'estimated','low',true)`,
        [pid, lon, lat, TODAY, Math.round(12000 + rnd() * 15000), Math.round(28000 + rnd() * 30000), SRC.demo]);
    }
  }
  // demo land parcels
  const landLocs = locs.filter((l) => ['shela', 'sanand', 'zundal', 'tragad', 'vaishnodevi-circle', 'gift-city', 'ambli', 'vastral', 'chandkheda'].includes(l.slug));
  let m = 0;
  for (const L of landLocs) {
    m++;
    const lon = L.x + (rnd() - 0.5) * 0.025, lat = L.y + (rnd() - 0.5) * 0.025;
    const a = 0.0008 + rnd() * 0.0015, b = 0.0006 + rnd() * 0.001, rot = rnd() * 0.0004;
    const poly = `MULTIPOLYGON(((${lon - a} ${lat - b},${lon + a} ${lat - b + rot},${lon + a - rot} ${lat + b},${lon - a} ${lat + b - rot},${lon - a} ${lat - b})))`;
    const use = pickR(['residential', 'commercial', 'agricultural', 'industrial', 'residential']);
    const pr = await q(`INSERT INTO land_parcels(city_id,locality_id,village,survey_no,block_no,tp_scheme,final_plot_no,geom,centroid,boundary_kind,area_sqm,land_use,zoning,na_status,fsi,road_frontage_m,road_width_m,corner_plot,is_demo,source_id,verification,confidence)
      VALUES ($1,$2,$3,$4,$5,$6,$7,ST_GeomFromText($8,4326),ST_Centroid(ST_GeomFromText($8,4326)),'approximate',
        ST_Area(ST_GeomFromText($8,4326)::geography),$9,'Demo — unverified',NULL,NULL,$10,$11,$12,true,$13,'estimated','low') RETURNING id`,
      [city, L.id, `Demo village (${L.slug})`, `DEMO-${100 + m}`, `DEMO-B${m}`, `DEMO-TP-${m}`, `DEMO-FP-${m * 7}`, poly, use,
       Math.round(20 + rnd() * 80), pickR([9, 12, 18, 24, 30]), rnd() > 0.7, SRC.demo]);
    const area = (await q('SELECT area_sqm FROM land_parcels WHERE id=$1', [pr.rows[0].id])).rows[0].area_sqm;
    const ratePerSqyd = Math.round(15000 + rnd() * 60000);
    await q(`INSERT INTO land_listings(parcel_id,status,asking_price,rate,rate_unit,contact_business_name,listed_on,is_demo,source_id,verification,confidence)
      VALUES ($1,$2,$3,$4,'per_sqyd','DEMO · Sample Realty (fictional)',$5,true,$6,'estimated','low')`,
      [pr.rows[0].id, pickR(['available', 'available', 'under_offer']), Math.round((area * 1.19599) * ratePerSqyd), ratePerSqyd, TODAY, SRC.demo]);
    await q(`INSERT INTO price_observations(subject_type,subject_id,geom,observed_on,price_kind,rate,rate_unit,area_basis,source_id,verification,confidence,is_demo)
      VALUES ('land_listing',$1,ST_SetSRID(ST_MakePoint($2,$3),4326),$4,'asking',$5,'per_sqyd','plot',$6,'estimated','low',true)`,
      [pr.rows[0].id, lon, lat, TODAY, ratePerSqyd, SRC.demo]);
  }
  console.log('demo projects', n, 'demo parcels', m);
}
await q('COMMIT');
const counts = (await q(`SELECT (SELECT count(*) FROM admin_boundaries) b,(SELECT count(*) FROM localities) l,(SELECT count(*) FROM pois) p,
  (SELECT count(*) FROM infrastructure) i,(SELECT count(*) FROM projects) pr,(SELECT count(*) FROM analytics_cells) c`)).rows[0];
console.log(counts);
await db.end();
