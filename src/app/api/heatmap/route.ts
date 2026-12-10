import { route, fc, HttpError } from '@/lib/api';
import { withDb } from '@/lib/db';

const LATEST_ASK = (cats: string, basis: string | null) => `
  SELECT DISTINCT ON (po.subject_id) ST_X(p.geom) lon, ST_Y(p.geom) lat, po.rate::float v, po.observed_on d, po.is_demo, po.area_basis, s.organization src
  FROM price_observations po JOIN projects p ON p.id::text = po.subject_id LEFT JOIN data_sources s ON s.id=po.source_id
  WHERE po.subject_type='project' AND po.price_kind='asking' AND po.rate_unit='per_sqft' AND (p.visibility = 'public' OR app_is_staff())
    AND p.category IN (${cats}) ${basis ? `AND po.area_basis='${basis}'` : ''} AND ($1::boolean OR NOT po.is_demo)
  ORDER BY po.subject_id, po.observed_on DESC`;

const LAYERS: Record<string, { label: string; unit: string; sql: (basis: string | null) => string | null; note?: string }> = {
  residential_asking: { label: 'Residential asking rate', unit: '₹ / sq ft', sql: (b) => LATEST_ASK(`'residential','mixed_use','plotted'`, b) },
  commercial_asking: { label: 'Commercial asking rate', unit: '₹ / sq ft', sql: (b) => LATEST_ASK(`'commercial'`, b) },
  land_asking: { label: 'Land asking rate', unit: '₹ / sq yd', sql: () => `SELECT ST_X(lp.centroid) lon, ST_Y(lp.centroid) lat, ll.rate::float v, ll.listed_on d, ll.is_demo, 'plot' area_basis, s.organization src
      FROM land_listings ll JOIN land_parcels lp ON lp.id=ll.parcel_id LEFT JOIN data_sources s ON s.id=ll.source_id
      WHERE ll.rate_unit='per_sqyd' AND (lp.visibility = 'public' OR app_is_staff()) AND ($1::boolean OR NOT ll.is_demo)` },
  rental: { label: 'Residential rent (mid-point)', unit: '₹ / month', sql: () => `SELECT ST_X(p.geom) lon, ST_Y(p.geom) lat, ((po.amount_min+po.amount_max)/2)::float v, po.observed_on d, po.is_demo, po.area_basis, s.organization src
      FROM price_observations po JOIN projects p ON p.id::text=po.subject_id LEFT JOIN data_sources s ON s.id=po.source_id
      WHERE po.price_kind='rental' AND ($1::boolean OR NOT po.is_demo)` },
  appreciation: { label: 'Asking-rate appreciation (CAGR, same basis)', unit: '% / yr', sql: () => `
      WITH s AS (SELECT po.subject_id, po.area_basis, min(observed_on) d0, max(observed_on) d1, bool_and(is_demo) is_demo,
          (array_agg(rate ORDER BY observed_on))[1] r0, (array_agg(rate ORDER BY observed_on DESC))[1] r1
        FROM price_observations po WHERE subject_type='project' AND price_kind='asking' AND rate_unit='per_sqft' GROUP BY 1,2 HAVING count(*) >= 2)
      SELECT ST_X(p.geom) lon, ST_Y(p.geom) lat,
        (power(s.r1/s.r0, 365.25/greatest(s.d1-s.d0,1)) - 1)*100 v, s.d1 d, s.is_demo, s.area_basis, 'derived' src
      FROM s JOIN projects p ON p.id::text=s.subject_id WHERE ($1::boolean OR NOT s.is_demo)` },
  inventory: { label: 'Available inventory (latest observation)', unit: 'units', sql: () => `SELECT DISTINCT ON (io.project_id) ST_X(p.geom) lon, ST_Y(p.geom) lat, io.available_units::float v, io.observed_on d, io.is_demo, io.inventory_kind area_basis, s.organization src
      FROM inventory_observations io JOIN projects p ON p.id=io.project_id LEFT JOIN data_sources s ON s.id=io.source_id
      WHERE io.available_units IS NOT NULL AND ($1::boolean OR NOT io.is_demo) ORDER BY io.project_id, io.observed_on DESC` },
  construction: { label: 'Construction activity (under-construction projects)', unit: 'projects', sql: () => `SELECT ST_X(geom) lon, ST_Y(geom) lat, 1::float v, updated_at::date d, is_demo, null area_basis, 'projects' src
      FROM projects WHERE status='under_construction' AND (visibility = 'public' OR app_is_staff()) AND ($1::boolean OR NOT is_demo)` },
  development_density: { label: 'Mapped building footprints (OSM coverage)', unit: 'buildings / 0.25 km² cell', note: 'Reflects OpenStreetMap mapping coverage, which is incomplete in Ahmedabad — not true built density.',
    sql: () => `SELECT ST_X(ST_Centroid(cell)) lon, ST_Y(ST_Centroid(cell)) lat, value::float v, retrieved_on d, false is_demo, null area_basis, 'OpenStreetMap contributors' src
      FROM analytics_cells WHERE layer='osm_building_coverage' AND $1::boolean IS NOT NULL` },
  transactions: { label: 'Registered transaction prices', unit: '₹ / sq ft', sql: () => `SELECT ST_X(geom) lon, ST_Y(geom) lat, (consideration/nullif(area_sqm*10.7639,0))::float v, registered_on d, is_demo, area_basis, 'registry' src
      FROM transaction_observations WHERE geom IS NOT NULL AND ($1::boolean OR NOT is_demo)` },
  transaction_activity: { label: 'Transaction activity', unit: 'registrations', sql: () => `SELECT ST_X(geom) lon, ST_Y(geom) lat, 1::float v, registered_on d, is_demo, area_basis, 'registry' src FROM transaction_observations WHERE geom IS NOT NULL AND ($1::boolean OR NOT is_demo)` },
  rental_yield: { label: 'Gross rental yield', unit: '%', sql: () => `
      SELECT ST_X(p.geom) lon, ST_Y(p.geom) lat, ((r.amount_min+r.amount_max)/2*12)/nullif((a.amount_min+a.amount_max)/2,0)*100 v, r.observed_on d, (r.is_demo OR a.is_demo) is_demo, a.area_basis, 'derived' src
      FROM projects p
      JOIN LATERAL (SELECT * FROM price_observations WHERE subject_type='project' AND subject_id=p.id::text AND price_kind='rental' ORDER BY observed_on DESC LIMIT 1) r ON true
      JOIN LATERAL (SELECT * FROM price_observations WHERE subject_type='project' AND subject_id=p.id::text AND price_kind='asking' AND amount_min IS NOT NULL ORDER BY observed_on DESC LIMIT 1) a ON true
      WHERE ($1::boolean OR NOT p.is_demo)`, note: 'Mid-point rent ÷ mid-point unit asking price; unit sizes are not matched, so treat as indicative only.' },
  population: { label: 'Population density', unit: 'people / km²', sql: () => null, note: 'No reliable, licensed ward-level population dataset is loaded. Census 2011 ward data can be imported via the admin geo upload.' },
};

export const GET = route(async (req, { session }) => {
  const sp = req.nextUrl.searchParams;
  const layer = sp.get('layer') ?? 'residential_asking';
  const def = LAYERS[layer];
  if (!def) throw new HttpError(400, 'Unknown layer', Object.keys(LAYERS));
  const basis = ['carpet', 'super_builtup', 'builtup'].includes(sp.get('basis') ?? '') ? sp.get('basis') : null;
  const includeDemo = sp.get('includeDemo') !== '0';
  const sql = def.sql(basis);
  const metaBase = { layer, label: def.label, unit: def.unit, note: def.note ?? null };
  if (!sql) return { available: false, reason: def.note, meta: metaBase, ...fc([]) };
  const rows = await withDb(session, async (c) => (await c.query(sql, [includeDemo])).rows.filter((r) => Number.isFinite(r.v)));
  if (!rows.length) return { available: false, reason: 'No observations for this layer in the database yet.', meta: metaBase, ...fc([]) };
  const vals = rows.map((r) => r.v).sort((a, b) => a - b);
  const q = (p: number) => vals[Math.min(vals.length - 1, Math.floor(p * vals.length))];
  const bases = [...new Set(rows.map((r) => r.area_basis).filter(Boolean))];
  const dates = rows.map((r) => r.d && new Date(r.d).getTime()).filter(Boolean) as number[];
  return {
    available: true,
    meta: {
      ...metaBase, sampleSize: rows.length, min: vals[0], max: vals[vals.length - 1], p10: q(0.1), p50: q(0.5), p90: q(0.9),
      dateFrom: dates.length ? new Date(Math.min(...dates)).toISOString().slice(0, 10) : null, dateTo: dates.length ? new Date(Math.max(...dates)).toISOString().slice(0, 10) : null,
      demoShare: rows.filter((r) => r.is_demo).length / rows.length, sources: [...new Set(rows.map((r) => r.src).filter(Boolean))],
      areaBases: bases, mixedBasisWarning: (layer.endsWith('_asking') && !basis && bases.length > 1) ? `Mixes ${bases.join(' + ')} area bases — pick one basis for a like-for-like surface.` : null,
      interpolated: true,
    },
    ...fc(rows.map((r) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [r.lon, r.lat] }, properties: { v: r.v, demo: r.is_demo } }))),
  };
});
