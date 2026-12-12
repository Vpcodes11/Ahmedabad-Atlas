// Stage 3: load normalised + geocoded data into PostGIS (idempotent upserts by ingest_key).
//   node scripts/ingest/load.mjs [--force]   (skips when the dataset hash equals the last successful load)
// Never overwrites a record whose verification class is higher than the incoming one (logs a conflict submission instead).
// Archives synthetic demo records once genuine projects exist.
import fs from 'node:fs';
import crypto from 'node:crypto';
import pg from 'pg';
import { loadEnv } from '../env.mjs';
loadEnv();

const N = 'data/real/normalized';
const need = ['projects.geo.json', 'developers.json', 'land.geo.json', 'market.json', 'infra.json'];
if (need.some((f) => !fs.existsSync(`${N}/${f}`))) { console.log('No normalised dataset present — skipping real-data load.'); process.exit(0); }
const read = (f) => JSON.parse(fs.readFileSync(`${N}/${f}`, 'utf8'));
const projects = read('projects.geo.json'), developers = read('developers.json'), land = read('land.geo.json'), market = read('market.json'), infra = read('infra.json');
const newLocs = fs.existsSync(`${N}/localities.new.json`) ? read('localities.new.json') : [];
const integrations = fs.existsSync('data/real/integrations.json') ? JSON.parse(fs.readFileSync('data/real/integrations.json', 'utf8')) : [];
const datasetHash = crypto.createHash('sha1').update(need.map((f) => fs.readFileSync(`${N}/${f}`)).join('')).update(JSON.stringify(newLocs)).update(JSON.stringify(integrations)).digest('hex');

const ownerUrl = process.env.DATABASE_URL_OWNER || process.env.DATABASE_URL;
const db = new pg.Client({ connectionString: ownerUrl, ssl: /sslmode=require|render\.com|neon\.tech|supabase/.test(ownerUrl ?? '') ? { rejectUnauthorized: false } : undefined });
await db.connect();
const q = (s, p) => db.query(s, p);
const last = (await q(`SELECT dataset_hash FROM ingest_runs WHERE job='load_real_data' AND status='succeeded' ORDER BY id DESC LIMIT 1`)).rows[0];
if (last?.dataset_hash === datasetHash && !process.argv.includes('--force')) { console.log('Real dataset unchanged — nothing to load.'); await db.end(); process.exit(0); }
const run = (await q(`INSERT INTO ingest_runs(job, dataset_hash) VALUES ('load_real_data',$1) RETURNING id`, [datasetHash])).rows[0].id;
const stats = { localities_added: 0, developers_upserted: 0, projects_inserted: 0, projects_updated: 0, projects_skipped_higher_verified: 0, projects_unpublished_no_location: 0, prices: 0, land: 0, market: 0, infra_updated: 0, infra_inserted: 0, infra_unplaced: 0, demo_archived: 0 };

try {
  await q('BEGIN');
  const city = (await q(`SELECT id FROM cities WHERE slug='ahmedabad'`)).rows[0].id;
  // source register rows for the research pipeline
  const SRC = {
    developer: ['developer_websites', 'Developers (official websites & project pages)', 'Official developer websites', 'Developer-published facts; individual project pages cited per record', 'developer_reported'],
    official: ['official_portals', 'Government / authority portals', 'Official portals (GIFT City, GIDC, AMC/AUDA notices)', 'Public official pages cited per record', 'officially_verified'],
    regulator: ['official_portals', 'Government / authority portals', 'Official portals (GIFT City, GIDC, AMC/AUDA notices)', 'Public official pages cited per record', 'officially_verified'],
    government: ['official_portals', 'Government / authority portals', 'Official portals (GIFT City, GIDC, AMC/AUDA notices)', 'Public official pages cited per record', 'officially_verified'],
    news: ['press', 'News publications', 'Press coverage', 'Factual details from reputable publications; cited per record', 'market_reported'],
    research: ['market_research', 'Research publishers', 'Market research reports (as quoted)', 'Published statistics at the stated geography', 'market_reported'],
    listing: ['listing_portals', 'Property listing portals', 'Listing portals (individual factual lookups)', 'Individual factual lookups only; no bulk copying', 'market_reported'],
    directory: ['directories', 'Business directories', 'Business directories', 'Cited per record', 'market_reported'],
    other: ['other_web', 'Other web sources', 'Other web sources', 'Cited per record', 'user_submitted'],
  };
  const srcId = {};
  for (const [type, [code, org, name, notes]] of Object.entries(SRC)) {
    const r = await q(`INSERT INTO data_sources(code,organization,name,access_method,status,terms_notes,last_checked) VALUES ($1,$2,$3,'manual_import','active',$4,current_date)
      ON CONFLICT (code) DO UPDATE SET last_checked=current_date RETURNING id`, [code, org, name, notes]);
    srcId[type] = r.rows[0].id;
  }
  const typeOf = (s) => (SRC[s?.type] ? s.type : 'other');
  const verOf = (s) => SRC[typeOf(s)][4];

  // localities discovered by the pipeline
  for (const l of newLocs) {
    const r = await q(`INSERT INTO localities(city_id,slug,name,kind,centroid,boundary_kind,osm_ref,source_id,source_url,retrieved_on,verification,confidence,description)
      VALUES ($1,$2,$3,'suburb',ST_SetSRID(ST_MakePoint($4,$5),4326),'none',$6,(SELECT id FROM data_sources WHERE code='nominatim'),$7,current_date,'user_submitted','medium',$8)
      ON CONFLICT (slug) DO UPDATE SET centroid=EXCLUDED.centroid, osm_ref=EXCLUDED.osm_ref, source_url=EXCLUDED.source_url WHERE localities.description LIKE '%added by the data pipeline%' RETURNING id`, [city, l.slug, l.name, l.lon, l.lat, l.osm, l.osm ? `https://www.openstreetmap.org/${l.osm}` : null, `Reference point from OSM feature (${l.category}); added by the data pipeline.`]);
    if (r.rowCount) stats.localities_added++;
  }
  // remove pipeline-added localities that resolved to a same-named place far outside the region
  const bad = (await q(`SELECT id FROM localities WHERE description LIKE '%added by the data pipeline%' AND name <> 'Dholera'
    AND ST_Distance(centroid::geography, ST_SetSRID(ST_MakePoint(72.57,23.03),4326)::geography) > 40000`)).rows.map((r) => r.id);
  if (bad.length) {
    await q('UPDATE projects SET locality_id = NULL WHERE locality_id = ANY($1)', [bad]);
    await q('UPDATE land_parcels SET locality_id = NULL WHERE locality_id = ANY($1)', [bad]);
    await q('UPDATE tp_schemes SET locality_id = NULL WHERE locality_id = ANY($1)', [bad]);
    await q('UPDATE market_observations SET locality_id = NULL WHERE locality_id = ANY($1)', [bad]);
    stats.bad_localities_removed = (await q('DELETE FROM localities WHERE id = ANY($1)', [bad])).rowCount;
  }
  await q(`UPDATE localities l SET jurisdiction = CASE WHEN EXISTS (SELECT 1 FROM admin_boundaries b WHERE b.kind='municipal_limit' AND ST_Intersects(b.geom,l.centroid)) THEN 'amc_ward_dataset' ELSE 'outside_mapped_amc' END,
    jurisdiction_note = CASE WHEN EXISTS (SELECT 1 FROM admin_boundaries b WHERE b.kind='municipal_limit' AND ST_Intersects(b.geom,l.centroid)) THEN 'Falls inside the DataMeet AMC ward polygons (dataset vintage unknown).' ELSE 'Outside the mapped AMC ward polygons; verify jurisdiction locally.' END
    WHERE l.jurisdiction = 'unknown'`);
  await q(`UPDATE localities SET jurisdiction='gandhinagar_city', jurisdiction_note='Gandhinagar — separate city, not Ahmedabad municipal territory.' WHERE slug IN ('kudasan','sargasan','raysan','randesan','koba','bhat','vavol') AND jurisdiction <> 'gandhinagar_city'`);

  // developers
  const devId = new Map();
  for (const d of developers) {
    const top = [...d.sources].sort((a, b) => (b.type === 'developer') - (a.type === 'developer'))[0];
    const slug = (d.key || 'developer').replace(/\s+/g, '-').slice(0, 70) || 'developer';
    const r = await q(`INSERT INTO developers(slug,name,website,phone,email,office_address,is_demo,visibility,source_id,source_url,retrieved_on,verification,confidence,ingest_key,alt_names,field_sources)
      VALUES ($1,$2,$3,$4,$5,$6,false,'public',$7,$8,current_date,$9,'medium',$10,$11,$12)
      ON CONFLICT (ingest_key) DO UPDATE SET name=EXCLUDED.name, website=EXCLUDED.website, phone=EXCLUDED.phone, email=EXCLUDED.email,
        office_address=EXCLUDED.office_address, alt_names=EXCLUDED.alt_names, source_url=EXCLUDED.source_url, source_id=EXCLUDED.source_id, field_sources=EXCLUDED.field_sources, updated_at=now()
        WHERE verification_rank(developers.verification) <= verification_rank(EXCLUDED.verification)
      RETURNING id`, [slug + (await slugTaken(slug, d.ingest_key) ? '-' + crypto.createHash('md5').update(d.ingest_key).digest('hex').slice(0, 4) : ''), d.name, d.website, d.phone, d.email, d.office_address,
      srcId[typeOf(top)], top?.url ?? null, verOf(top), d.ingest_key, d.alt_names, JSON.stringify({ sources: d.sources.map((s) => ({ url: s.url, name: s.name, type: s.type })) })]);
    const id = r.rows[0]?.id ?? (await q('SELECT id FROM developers WHERE ingest_key=$1', [d.ingest_key])).rows[0]?.id;
    if (id) { devId.set(d.key, id); stats.developers_upserted++; }
  }
  async function slugTaken(slug, key) { return (await q('SELECT 1 FROM developers WHERE slug=$1 AND coalesce(ingest_key,\'\') <> $2', [slug, key])).rowCount > 0; }

  // projects
  await q('SELECT 1'); // (locality ids are resolved below after any additions)
  const locId = new Map((await q('SELECT slug, id FROM localities')).rows.map((r) => [r.slug, r.id]));
  for (const p of projects) {
    const geo = p.geo ?? { accuracy: 'unverified' };
    const published = geo.accuracy !== 'unverified';
    if (!published) stats.projects_unpublished_no_location++;
    const top = p.field_sources?.name ?? p.sources[0];
    const existing = (await q('SELECT id, verification FROM projects WHERE ingest_key=$1', [p.ingest_key])).rows[0];
    if (existing) {
      const cmp = (await q('SELECT verification_rank($1) > verification_rank($2) AS higher', [existing.verification, p.verification])).rows[0];
      if (cmp.higher) {
        await q(`INSERT INTO submissions(subject_type,subject_id,kind,payload,note) VALUES ('project',$1,'conflict',$2,'Pipeline data has lower verification than the stored record; not applied.')`, [existing.id, JSON.stringify({ ingest_key: p.ingest_key, name: p.name })]);
        stats.projects_skipped_higher_verified++; continue;
      }
    }
    const slugBase = p.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'project';
    const slug = existing ? null : `${slugBase}-${crypto.createHash('md5').update(p.ingest_key).digest('hex').slice(0, 5)}`;
    const dp = {}; for (const f of ['launch_date', 'expected_completion', 'possession_date', 'registration_date']) if (p[f]) dp[f] = p[f].precision;
    const vals = [p.name, p.developer_key ? devId.get(p.developer_key) ?? null : null, p.category ?? 'other', p.status ?? 'unknown', p.address ?? null, p.locality_slug ? locId.get(p.locality_slug) ?? null : null,
      geo.lon ?? 72.5714, geo.lat ?? 23.0225, p.rera_number ?? null, p.website ?? null, p.launch_date?.date ?? null, p.expected_completion?.date ?? null, p.possession_date?.date ?? null,
      p.towers ?? null, p.floors ?? null, p.total_units ?? null, p.configurations ?? [], p.amenities ?? [], p.phone ?? null, p.email ?? null, p.sales_office_address ?? null,
      published ? 'public' : 'draft', srcId[typeOf(top)], top?.url ?? null, p.verification, p.confidence, p.alt_names ?? [], p.pin_code ?? null, p.registration_date?.date ?? null,
      JSON.stringify(dp), geo.accuracy, geo.source ?? null, geo.note ?? null, JSON.stringify({ ...p.field_sources, all_sources: p.sources.map((s) => ({ url: s.url, name: s.name, type: s.type, retrieved: s.retrieved })) }),
      JSON.stringify(p.conflicts ?? []), JSON.stringify(p.original_values ?? {}), p.notes ? `Research notes: ${p.notes}`.slice(0, 2000) : null];
    let id;
    if (existing) {
      await q(`UPDATE projects SET name=$1, developer_id=$2, category=$3, status=$4, address=$5, locality_id=$6, geom=ST_SetSRID(ST_MakePoint($7,$8),4326), rera_number=$9, website=$10, launch_date=$11, expected_completion=$12,
        possession_date=$13, towers_count=$14, floors_max=$15, total_units=$16, configurations=$17, amenities=$18, phone=$19, email=$20, sales_office_address=$21, visibility=CASE WHEN visibility='archived' THEN visibility ELSE $22 END,
        source_id=$23, source_url=$24, verification=$25, confidence=$26, alt_names=$27, pin_code=$28, registration_date=$29, date_precision=$30, geocode_accuracy=$31, geocode_source=$32, geocode_note=$33,
        field_sources=$34, conflicts=$35, original_values=$36, description=$37, retrieved_on=current_date, version=version+1, updated_at=now() WHERE id=$38`, [...vals, existing.id]);
      id = existing.id; stats.projects_updated++;
      const prev = (await q(`SELECT status FROM project_status_history WHERE project_id=$1 ORDER BY observed_on DESC, id DESC LIMIT 1`, [id])).rows[0];
      if (prev?.status !== (p.status ?? 'unknown')) await addStatus(id, p);
    } else {
      id = (await q(`INSERT INTO projects(name,developer_id,category,status,address,locality_id,geom,rera_number,website,launch_date,expected_completion,possession_date,towers_count,floors_max,total_units,configurations,amenities,
        phone,email,sales_office_address,visibility,source_id,source_url,verification,confidence,alt_names,pin_code,registration_date,date_precision,geocode_accuracy,geocode_source,geocode_note,field_sources,conflicts,original_values,description,
        retrieved_on,city_id,slug,is_demo,status_verified)
        VALUES ($1,$2,$3,$4,$5,$6,ST_SetSRID(ST_MakePoint($7,$8),4326),$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30,$31,$32,$33,$34,$35,$36,$37,current_date,$38,$39,false,false) RETURNING id`,
        [...vals, city, slug])).rows[0].id;
      await q('UPDATE projects SET ingest_key=$1 WHERE id=$2', [p.ingest_key, id]);
      stats.projects_inserted++;
      await addStatus(id, p);
    }
    // price observation (dated; never deletes history)
    if (p.price_min_inr || p.price_max_inr || p.price_per_sqft) {
      const fs_ = p.field_sources?.price_min_inr ?? p.field_sources?.price_per_sqft ?? p.field_sources?.price_max_inr ?? top;
      const observed = p.price_observed_on ?? fs_?.retrieved ?? new Date().toISOString().slice(0, 10);
      const basis = ['carpet', 'super_builtup', 'builtup'].includes(p.price_basis) ? p.price_basis : 'unknown';
      const key = `price:${p.ingest_key}:${observed}:${p.price_min_inr ?? ''}:${p.price_max_inr ?? ''}:${p.price_per_sqft ?? ''}`;
      const r = await q(`INSERT INTO price_observations(subject_type,subject_id,geom,observed_on,price_kind,amount_min,amount_max,rate,rate_unit,area_basis,source_id,source_url,source_name,retrieved_on,verification,confidence,is_demo,ingest_key,original_text)
        VALUES ('project',$1::text,(SELECT geom FROM projects WHERE id::text=$1::text),$2,'asking',$3,$4,$5,CASE WHEN $5::numeric IS NULL THEN NULL ELSE 'per_sqft' END,$6,$7,$8,$9,current_date,$10,'medium',false,$11,$12) ON CONFLICT (ingest_key) DO NOTHING`,
        [id, observed, p.price_min_inr ?? null, p.price_max_inr ?? null, p.price_per_sqft ?? null, basis, srcId[typeOf(fs_)], fs_?.url ?? null, fs_?.name ?? null, verOf(fs_), key, p.price_text ?? null]);
      stats.prices += r.rowCount;
    }
  }
  async function addStatus(id, p) {
    const s = p.field_sources?.status ?? p.sources[0];
    await q(`INSERT INTO project_status_history(project_id,status,observed_on,note,source_id,source_url,verification,confidence) VALUES ($1,$2,coalesce($3::date,current_date),$4,$5,$6,$7,'medium')`,
      [id, p.status ?? 'unknown', s?.retrieved ?? null, 'Status as published by source', srcId[typeOf(s)], s?.url ?? null, verOf(s)]);
  }

  // land
  for (const l of land) {
    if (!l.geo || l.geo.accuracy === 'unverified') continue;
    const src = l.sources[0];
    const area = l.area_sqm ?? null;
    const r = await q(`INSERT INTO land_parcels(city_id,locality_id,village,survey_no,block_no,tp_scheme,original_plot_no,final_plot_no,centroid,boundary_kind,area_sqm,land_use,is_demo,visibility,source_id,source_url,retrieved_on,verification,confidence,ingest_key,title,issuer,geocode_accuracy,field_sources)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,ST_SetSRID(ST_MakePoint($9,$10),4326),'none',$11,$12,false,'public',$13,$14,current_date,$15,'medium',$16,$17,$18,$19,$20)
      ON CONFLICT (ingest_key) DO UPDATE SET area_sqm=EXCLUDED.area_sqm, title=EXCLUDED.title, field_sources=EXCLUDED.field_sources, updated_at=now() RETURNING id`,
      [city, l.locality_slug ? locId.get(l.locality_slug) ?? null : null, l.village, l.survey_no, l.block_no, l.tp_scheme, l.original_plot_no, l.final_plot_no, l.geo.lon, l.geo.lat, area,
       ['residential', 'commercial', 'industrial', 'agricultural', 'mixed', 'institutional'].includes(l.land_use) ? l.land_use : 'unknown', srcId[typeOf(src)], src.url, verOf(src), l.ingest_key, l.title, l.issuer, l.geo.accuracy,
       JSON.stringify({ sources: l.sources, area_original: l.area_original, geo_source: l.geo.source })]);
    const pid = r.rows[0].id;
    const unit = { per_sqm: 'per_sqm', per_sqyd: 'per_sqyd', per_sqft: 'per_sqft' }[l.price_unit] ?? null;
    const status = /sold|allotted/.test(l.status) ? 'sold' : /available|auction/.test(l.status) ? 'available' : 'available';
    await q(`DELETE FROM land_listings WHERE parcel_id=$1 AND source_url=$2`, [pid, src.url]);
    await q(`INSERT INTO land_listings(parcel_id,status,asking_price,rate,rate_unit,contact_business_name,listed_on,is_demo,source_id,source_url,verification,confidence,price_kind,event_date,notes)
      VALUES ($1,$2,$3,$4,$5,$6,coalesce($7::date,current_date),false,$8,$9,$10,'medium',$11,$7,$12)`,
      [pid, status, l.price_unit === 'total' ? l.price_value : null, unit ? l.price_value : null, unit, l.issuer, l.event_date, srcId[typeOf(src)], src.url, verOf(src), l.price_kind, l.notes]);
    stats.land++;
  }

  // market statistics (pipeline-owned rows are replaced to match the current dataset; history lives in the research files)
  await q(`DELETE FROM market_observations WHERE ingest_key LIKE 'mkt:%' AND NOT (ingest_key = ANY($1))`, [market.map((m) => m.ingest_key)]);
  for (const m of market) {
    const r = await q(`INSERT INTO market_observations(ingest_key,geography,locality_id,metric,definition,value,value_min,value_max,extra,unit,period,period_start,publisher,published_on,source_url,source_name,retrieved_on,notes)
      VALUES ($1,$2,(SELECT id FROM localities WHERE lower(name)=lower($3)),$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18) ON CONFLICT (ingest_key) DO UPDATE SET period_start=EXCLUDED.period_start, published_on=EXCLUDED.published_on, definition=EXCLUDED.definition, extra=EXCLUDED.extra, locality_id=EXCLUDED.locality_id`,
      [m.ingest_key, m.geography, m.locality, m.metric, m.definition, m.value, m.value_min ?? null, m.value_max ?? null, JSON.stringify(m.extra ?? {}), m.unit, m.period, m.period_start, m.publisher, m.published_on, m.source.url, m.source.name, m.source.retrieved, m.notes]);
    stats.market += r.rowCount;
  }

  // infrastructure status: update OSM features by name; insert estates/parks at locality points (flagged approximate)
  for (const i of infra) {
    const src = i.sources[0];
    const match = (await q(`SELECT id FROM infrastructure WHERE kind=$1 AND similarity(lower(coalesce(name,'')), lower($2)) > 0.45 ORDER BY similarity(lower(coalesce(name,'')), lower($2)) DESC LIMIT 1`,
      [i.kind === 'metro_station' ? 'metro_station' : i.kind, i.name.replace(/metro station/i, '').trim()])).rows[0];
    if (match) {
      await q(`UPDATE infrastructure SET status=$2, status_as_of=$3, source_url=$4, verification=$5, properties = properties || jsonb_build_object('status_source',$4::text,'details',$6::text,'note','Status from cited source; geometry from OSM'), ingest_key=coalesce(ingest_key,$7) WHERE id=$1`,
        [match.id, i.status, i.status_as_of, src.url, verOf(src), i.details, i.ingest_key]);
      stats.infra_updated++;
    } else if (i.locality && ['industrial_estate', 'business_park', 'other', 'sez'].includes(i.kind)) {
      const r = await q(`INSERT INTO infrastructure(city_id,kind,name,status,geom,properties,source_url,retrieved_on,verification,confidence,ingest_key,status_as_of)
        SELECT $1,$2,$3,$4,l.centroid,jsonb_build_object('details',$5::text,'location_note','Shown at locality reference point — exact boundary not available'),$6,current_date,$7,'low',$8,$9
        FROM localities l WHERE lower(l.name)=lower($10) ON CONFLICT (ingest_key) DO NOTHING`, [city, i.kind, i.name, i.status, i.details, src.url, verOf(src), i.ingest_key, i.status_as_of, i.locality]);
      stats.infra_inserted += r.rowCount;
    } else stats.infra_unplaced++;
  }

  // AUDA town planning schemes (official list)
  const tpCsv = 'data/real/downloads/auda_tp_scheme_list_2026-12-10.csv';
  if (fs.existsSync(tpCsv)) {
    const rows = fs.readFileSync(tpCsv, 'utf8').trim().split('\n').slice(1).map((l) => l.match(/("([^"]|"")*"|[^,]*)(,|$)/g).map((c) => c.replace(/,$/, '').replace(/^"|"$/g, '').replace(/""/g, '"')));
    const d = (v) => { const m = (v || '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/); return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : null; };
    for (const r of rows) {
      const [, no, area, draft, prelim, fin, , pdf] = r; if (!no) continue;
      const stage = d(fin) ? 'final' : d(prelim) ? 'preliminary' : d(draft) ? 'draft' : 'unknown';
      await q(`INSERT INTO tp_schemes(authority,tps_no,area_village,draft_sanctioned_on,preliminary_sanctioned_on,final_sanctioned_on,stage,document_url,locality_id,source_url,retrieved_on)
        VALUES ('AUDA',$1,$2,$3,$4,$5,$6,$7,(SELECT id FROM localities WHERE $2 ILIKE '%'||name||'%' ORDER BY length(name) DESC LIMIT 1),'https://www.auda.org.in','2026-12-10')
        ON CONFLICT (authority,tps_no,area_village) DO UPDATE SET draft_sanctioned_on=EXCLUDED.draft_sanctioned_on, preliminary_sanctioned_on=EXCLUDED.preliminary_sanctioned_on, final_sanctioned_on=EXCLUDED.final_sanctioned_on, stage=EXCLUDED.stage, document_url=EXCLUDED.document_url`,
        [no.trim(), area?.trim() || null, d(draft), d(prelim), d(fin), stage, pdf ? `https://www.auda.org.in${pdf.trim()}` : null]);
      stats.tp_schemes = (stats.tp_schemes ?? 0) + 1;
    }
  }

  // source integration registry
  for (const s of integrations) await q(`INSERT INTO source_integrations(code,name,url,status,method,last_attempt,detail) VALUES ($1,$2,$3,$4,$5,$6,$7)
    ON CONFLICT (code) DO UPDATE SET status=EXCLUDED.status, method=EXCLUDED.method, last_attempt=EXCLUDED.last_attempt, detail=EXCLUDED.detail, url=EXCLUDED.url, name=EXCLUDED.name`,
    [s.code, s.name, s.url, s.status, s.method, s.last_attempt, s.detail]);

  // records produced by earlier pipeline runs whose keys no longer exist (e.g. after improved matching) are archived, not deleted
  stats.orphans_archived = (await q(`UPDATE projects SET visibility='archived', geocode_note=coalesce(geocode_note,'') || ' · no longer in the pipeline dataset'
    WHERE NOT is_demo AND ingest_key IS NOT NULL AND visibility <> 'archived' AND NOT (ingest_key = ANY($1))`, [projects.map((p) => p.ingest_key)])).rowCount;
  stats.orphans_archived += (await q(`UPDATE land_parcels SET visibility='archived' WHERE NOT is_demo AND ingest_key IS NOT NULL AND visibility <> 'archived' AND NOT (ingest_key = ANY($1))`, [land.map((l) => l.ingest_key)])).rowCount;

  // source policy: remove everything that came from excluded sources (config/source_policy.json)
  const excludedRe = JSON.parse(fs.readFileSync('config/source_policy.json', 'utf8')).excluded.map((e) => e.domain.replace(/\./g, '\\.')).join('|');
  stats.policy_prices_deleted = (await q(`DELETE FROM price_observations WHERE source_url ~ $1`, [excludedRe])).rowCount;
  stats.policy_projects_deleted = (await q(`DELETE FROM projects WHERE NOT is_demo AND ingest_key IS NOT NULL AND visibility='archived' AND NOT (ingest_key = ANY($1))
    AND field_sources::text ~ $2`, [projects.map((p) => p.ingest_key), excludedRe])).rowCount;
  stats.policy_projects_deleted += (await q(`DELETE FROM land_parcels WHERE NOT is_demo AND visibility='archived' AND source_url ~ $1`, [excludedRe])).rowCount;
  const devKeys = developers.map((d) => d.ingest_key).filter(Boolean);
  await q(`UPDATE projects SET developer_id=NULL WHERE visibility<>'public' AND developer_id IN (SELECT id FROM developers WHERE NOT is_demo AND ingest_key IS NOT NULL AND NOT (ingest_key = ANY($1)))`, [devKeys]);
  stats.stale_developers_removed = (await q(`DELETE FROM developers d WHERE NOT is_demo AND ingest_key IS NOT NULL AND NOT (ingest_key = ANY($1))
    AND NOT EXISTS (SELECT 1 FROM projects p WHERE p.developer_id=d.id)`, [devKeys])).rowCount;

  // isolate demo data from production views once genuine records exist
  const real = Number((await q(`SELECT count(*) FROM projects WHERE NOT is_demo AND visibility='public'`)).rows[0].count);
  if (real > 0) {
    stats.demo_archived = (await q(`UPDATE projects SET visibility='archived' WHERE is_demo AND visibility<>'archived'`)).rowCount;
    await q(`UPDATE land_parcels SET visibility='archived' WHERE is_demo`);
    await q(`UPDATE developers SET visibility='archived' WHERE is_demo`);
  }
  await q('COMMIT');
  await q(`UPDATE ingest_runs SET status='succeeded', finished_at=now(), stats=$2 WHERE id=$1`, [run, JSON.stringify(stats)]);
  console.log('loaded', stats);
} catch (e) {
  await q('ROLLBACK');
  await q(`UPDATE ingest_runs SET status='failed', finished_at=now(), error=$2, stats=$3 WHERE id=$1`, [run, String(e.stack ?? e).slice(0, 4000), JSON.stringify(stats)]);
  console.error('load failed:', e.message); process.exitCode = 1;
}
await db.end();
