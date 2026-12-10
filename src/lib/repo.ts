import 'server-only';
import type { PoolClient } from 'pg';
import type { Filters } from './shared/filters';
import { projectColor } from './shared/vocab';

export const PROJECT_LIST_SQL = `
SELECT p.id, p.slug, p.name, p.category, p.status, p.status_verified, p.is_demo, p.verification, p.confidence, p.rera_number,
  p.total_units, p.configurations, p.launch_date, p.geocode_accuracy, p.expected_completion, p.possession_date, p.updated_at, p.visibility,
  ST_X(p.geom) AS lon, ST_Y(p.geom) AS lat,
  d.name AS developer_name, d.slug AS developer_slug, l.name AS locality_name, l.slug AS locality_slug,
  a.rate AS asking_rate, a.rate_unit AS asking_rate_unit, a.area_basis AS asking_basis, a.amount_min, a.amount_max, a.observed_on AS asking_on, a.verification AS asking_verification,
  inv.available_units, inv.booked_units, inv.inventory_kind, inv.observed_on AS inventory_on
FROM projects p
LEFT JOIN developers d ON d.id = p.developer_id
LEFT JOIN localities l ON l.id = p.locality_id
LEFT JOIN LATERAL (SELECT * FROM price_observations po WHERE po.subject_type='project' AND po.subject_id=p.id::text AND po.price_kind='asking' ORDER BY observed_on DESC LIMIT 1) a ON true
LEFT JOIN LATERAL (SELECT * FROM inventory_observations io WHERE io.project_id=p.id ORDER BY observed_on DESC LIMIT 1) inv ON true`;

export function projectWhere(f: Filters, bbox: number[] | null, params: unknown[]) {
  const w: string[] = ["(p.visibility = 'public' OR app_is_staff())"];
  const add = (v: unknown) => { params.push(v); return `$${params.length}`; };
  if (bbox) w.push(`p.geom && ST_MakeEnvelope(${add(bbox[0])},${add(bbox[1])},${add(bbox[2])},${add(bbox[3])},4326)`);
  if (f.q) { const v = add(`%${f.q}%`); w.push(`(p.name ILIKE ${v} OR d.name ILIKE ${v} OR p.rera_number ILIKE ${v} OR l.name ILIKE ${v})`); }
  if (f.categories?.length) w.push(`p.category = ANY(${add(f.categories)})`);
  if (f.statuses?.length) w.push(`p.status = ANY(${add(f.statuses)})`);
  if (f.developer) w.push(`d.slug = ${add(f.developer)}`);
  if (f.locality) w.push(`l.slug = ${add(f.locality)}`);
  if (f.configs?.length) w.push(`p.configurations && ${add(f.configs)}::text[]`);
  if (f.budgetMax != null) w.push(`a.amount_min <= ${add(f.budgetMax)}`);
  if (f.budgetMin != null) w.push(`a.amount_max >= ${add(f.budgetMin)}`);
  if (f.rateMin != null) w.push(`a.rate >= ${add(f.rateMin)} AND a.rate_unit='per_sqft'`);
  if (f.rateMax != null) w.push(`a.rate <= ${add(f.rateMax)} AND a.rate_unit='per_sqft'`);
  if (f.launchFrom != null) w.push(`extract(year from p.launch_date) >= ${add(f.launchFrom)}`);
  if (f.launchTo != null) w.push(`extract(year from p.launch_date) <= ${add(f.launchTo)}`);
  if (f.possessionTo != null) w.push(`coalesce(p.possession_date, p.expected_completion) <= make_date(${add(f.possessionTo)}::int,12,31)`);
  if (f.reraOnly) w.push(`p.rera_number IS NOT NULL`);
  if (f.metroKm != null) w.push(`EXISTS (SELECT 1 FROM infrastructure i WHERE i.kind='metro_station' AND ST_DWithin(i.geom::geography, p.geom::geography, ${add(f.metroKm * 1000)}))`);
  if (f.roadKm != null) w.push(`EXISTS (SELECT 1 FROM infrastructure i WHERE i.kind='highway' AND ST_DWithin(i.geom::geography, p.geom::geography, ${add(f.roadKm * 1000)}))`);
  if (f.minAvailable != null) w.push(`inv.available_units >= ${add(f.minAvailable)}`);
  if (f.verification?.length) w.push(`p.verification = ANY(${add(f.verification)})`);
  if (f.includeDemo === false) w.push('NOT p.is_demo');
  if (f.year != null) w.push(`(p.launch_date IS NULL OR extract(year from p.launch_date) <= ${add(f.year)})`);
  if (f.updatedSinceDays != null) w.push(`p.updated_at >= now() - make_interval(days => ${add(f.updatedSinceDays)}::int)`);
  return w.join(' AND ');
}

export function projectFeature(r: any) {
  return {
    type: 'Feature', id: r.id,
    geometry: { type: 'Point', coordinates: [Number(r.lon), Number(r.lat)] },
    properties: {
      id: r.id, slug: r.slug, name: r.name, category: r.category, status: r.status, status_verified: r.status_verified,
      color: projectColor(r.category, r.status, r.status_verified), is_demo: r.is_demo, verification: r.verification,
      developer: r.developer_name, developer_slug: r.developer_slug, locality: r.locality_name, locality_slug: r.locality_slug,
      rera: r.rera_number, total_units: r.total_units, configurations: r.configurations,
      asking_rate: r.asking_rate != null ? Number(r.asking_rate) : null, asking_rate_unit: r.asking_rate_unit, asking_basis: r.asking_basis,
      amount_min: r.amount_min != null ? Number(r.amount_min) : null, amount_max: r.amount_max != null ? Number(r.amount_max) : null,
      available_units: r.available_units, inventory_kind: r.inventory_kind,
      launch_year: r.launch_date ? new Date(r.launch_date).getFullYear() : null,
      completion: r.expected_completion, visibility: r.visibility, geo: r.geocode_accuracy,
    },
  };
}

/** Nearby POI summary within radii, straight-line distances. */
export async function nearbySummary(c: PoolClient, lon: number, lat: number) {
  const pt = `ST_SetSRID(ST_MakePoint($1,$2),4326)::geography`;
  const counts = (await c.query(`SELECT category,
      count(*) FILTER (WHERE d <= 1000) AS r1, count(*) FILTER (WHERE d <= 3000) AS r3,
      count(*) FILTER (WHERE d <= 5000) AS r5, count(*) AS r10
    FROM (SELECT category, ST_Distance(geom::geography, ${pt}) d FROM pois WHERE ST_DWithin(geom::geography, ${pt}, 10000)) s GROUP BY category ORDER BY category`, [lon, lat])).rows;
  const nearest = (await c.query(`SELECT DISTINCT ON (category) category, name, round(ST_Distance(geom::geography, ${pt})) AS meters, ST_X(geom) lon, ST_Y(geom) lat
    FROM pois WHERE ST_DWithin(geom::geography, ${pt}, 15000) ORDER BY category, geom::geography <-> ${pt}`, [lon, lat])).rows;
  const metro = (await c.query(`SELECT name, status, round(ST_Distance(geom::geography, ${pt})) meters FROM infrastructure WHERE kind='metro_station' ORDER BY geom::geography <-> ${pt} LIMIT 3`, [lon, lat])).rows;
  const rail = (await c.query(`SELECT name, round(ST_Distance(geom::geography, ${pt})) meters FROM infrastructure WHERE kind='railway_station' ORDER BY geom::geography <-> ${pt} LIMIT 1`, [lon, lat])).rows[0] ?? null;
  const road = (await c.query(`SELECT round(min(ST_Distance(geom::geography, ${pt}))) meters FROM infrastructure WHERE kind='highway'`, [lon, lat])).rows[0]?.meters ?? null;
  const airport = (await c.query(`SELECT name, round(ST_Distance(geom::geography, ${pt})) meters FROM infrastructure WHERE kind='airport' ORDER BY 2 LIMIT 1`, [lon, lat])).rows[0] ?? null;
  const ward = (await c.query(`SELECT code, name FROM admin_boundaries WHERE kind='ward' AND ST_Intersects(geom, ST_SetSRID(ST_MakePoint($1,$2),4326)) LIMIT 1`, [lon, lat])).rows[0] ?? null;
  return { counts, nearest, metro, rail, majorRoadMeters: road, airport, ward, distanceKind: 'straight_line' as const };
}

/** Saves a version snapshot before an update. */
export async function snapshot(c: PoolClient, table: 'projects' | 'land_parcels' | 'developers', id: string | number, userId: number | null, note: string) {
  const geomCols = table === 'projects' ? ", ST_AsGeoJSON(geom)::json AS geom_json, ST_AsGeoJSON(footprint)::json AS footprint_json" : table === 'land_parcels' ? ', ST_AsGeoJSON(geom)::json AS geom_json, ST_AsGeoJSON(centroid)::json AS centroid_json' : '';
  const row = (await c.query(`SELECT t.* ${geomCols} FROM ${table} t WHERE id=$1`, [id])).rows[0];
  if (!row) return null;
  delete row.geom; delete row.footprint; delete row.centroid;
  await c.query('INSERT INTO record_versions(subject_type,subject_id,version,data,changed_by,change_note) VALUES ($1,$2,$3,$4,$5,$6)',
    [table, String(id), row.version ?? 1, JSON.stringify(row), userId, note]);
  return row;
}
