import { route, HttpError } from '@/lib/api';
import { withDb } from '@/lib/db';
import { nearbySummary } from '@/lib/repo';

// Locality intelligence. Analysis area = OSM boundary when available, otherwise a 2 km radius around the
// reference point (clearly reported as `analysisArea.kind`).
export const GET = route(async (req, { session, params }) => withDb(session, async (c) => {
  const radiusM = Math.min(Number(req.nextUrl.searchParams.get('radius') ?? 2000), 10000);
  const l = (await c.query(`SELECT l.*, ST_X(centroid) lon, ST_Y(centroid) lat, ST_AsGeoJSON(boundary)::json boundary_geojson,
      round((ST_Area(boundary::geography)/1e6)::numeric,2) boundary_km2, s.organization source_org, s.license source_license
    FROM localities l LEFT JOIN data_sources s ON s.id=l.source_id WHERE slug=$1`, [params.slug])).rows[0];
  if (!l) throw new HttpError(404, 'Locality not found');
  const useBoundary = !!l.boundary_geojson && Number(l.boundary_km2) > 0.2;
  const area = useBoundary ? `(SELECT boundary FROM localities WHERE id=${Number(l.id)})` : `ST_Buffer(ST_SetSRID(ST_MakePoint(${Number(l.lon)},${Number(l.lat)}),4326)::geography, ${radiusM})::geometry`;
  const inArea = (col: string) => `ST_Intersects(${col}, ${area})`;

  const projects = (await c.query(`SELECT p.status, p.category, p.is_demo, count(*) n, sum(inv.available_units) available
    FROM projects p LEFT JOIN LATERAL (SELECT available_units FROM inventory_observations WHERE project_id=p.id ORDER BY observed_on DESC LIMIT 1) inv ON true
    WHERE (p.visibility = 'public' OR app_is_staff()) AND (${inArea('p.geom')} OR p.locality_id=$1) GROUP BY 1,2,3`, [l.id])).rows;

  const rates = (await c.query(`WITH latest AS (
      SELECT DISTINCT ON (po.subject_id) po.*, p.category, p.is_demo AS p_demo FROM price_observations po JOIN projects p ON p.id::text=po.subject_id
      WHERE po.subject_type='project' AND po.price_kind='asking' AND (p.visibility = 'public' OR app_is_staff()) AND (${inArea('p.geom')} OR p.locality_id=$1)
      ORDER BY po.subject_id, po.observed_on DESC)
    SELECT CASE WHEN category IN ('commercial') THEN 'commercial' ELSE 'residential' END AS segment, area_basis, rate_unit,
      count(*) n, round(avg(rate)) avg, round(percentile_cont(0.5) WITHIN GROUP (ORDER BY rate)::numeric) median, min(rate) min, max(rate) max,
      bool_and(is_demo) all_demo, min(observed_on) from_date, max(observed_on) to_date
    FROM latest GROUP BY 1,2,3 ORDER BY 1,2`, [l.id])).rows;

  const rental = (await c.query(`SELECT min(amount_min) min, max(amount_max) max, count(*) n, bool_and(po.is_demo) all_demo
    FROM price_observations po JOIN projects p ON p.id::text=po.subject_id
    WHERE po.price_kind='rental' AND (${inArea('p.geom')} OR p.locality_id=$1)`, [l.id])).rows[0];

  const trend = (await c.query(`SELECT extract(year from observed_on)::int yr, area_basis, round(percentile_cont(0.5) WITHIN GROUP (ORDER BY rate)::numeric) median, count(*) n, bool_and(po.is_demo) all_demo
    FROM price_observations po JOIN projects p ON p.id::text=po.subject_id
    WHERE po.subject_type='project' AND po.price_kind='asking' AND po.rate_unit='per_sqft' AND (${inArea('p.geom')} OR p.locality_id=$1)
    GROUP BY 1,2 ORDER BY 1`, [l.id])).rows;

  const transactions = (await c.query(`SELECT count(*) n FROM transaction_observations t WHERE ${inArea('t.geom')}`)).rows[0];
  const developers = (await c.query(`SELECT d.slug, d.name, d.is_demo, count(*) n FROM projects p JOIN developers d ON d.id=p.developer_id
    WHERE (p.visibility = 'public' OR app_is_staff()) AND (${inArea('p.geom')} OR p.locality_id=$1) GROUP BY 1,2,3 ORDER BY n DESC LIMIT 8`, [l.id])).rows;
  const poiLists = (await c.query(`SELECT category, json_agg(json_build_object('name',name,'meters',meters) ORDER BY meters) FILTER (WHERE rn<=6) items, count(*) total FROM (
      SELECT category, name, round(ST_Distance(geom::geography, ST_SetSRID(ST_MakePoint($1,$2),4326)::geography)) meters,
        row_number() OVER (PARTITION BY category ORDER BY geom::geography <-> ST_SetSRID(ST_MakePoint($1,$2),4326)::geography) rn
      FROM pois WHERE ${inArea('geom')}) s GROUP BY category`, [l.lon, l.lat])).rows;
  const infra = (await c.query(`SELECT kind, status, name, round(ST_Distance(geom::geography, ST_SetSRID(ST_MakePoint($1,$2),4326)::geography)) meters
    FROM infrastructure WHERE kind IN ('metro_station','railway_station','airport') AND ST_DWithin(geom::geography, ST_SetSRID(ST_MakePoint($1,$2),4326)::geography, 4000)
    ORDER BY meters LIMIT 12`, [l.lon, l.lat])).rows;
  const coverage = (await c.query(`SELECT coalesce(sum(value),0) buildings, coalesce(sum((props->>'tall_count')::int),0) tall FROM analytics_cells WHERE layer='osm_building_coverage' AND ${inArea('ST_Centroid(cell)')}`)).rows[0];
  const wards = (await c.query(`SELECT code, name FROM admin_boundaries WHERE kind='ward' AND ST_Intersects(geom, ${area}) ORDER BY code::int NULLS LAST`)).rows;
  const nearby = await nearbySummary(c, Number(l.lon), Number(l.lat));

  return {
    locality: { ...l, boundary: undefined, centroid: undefined },
    analysisArea: useBoundary ? { kind: 'osm_boundary', km2: Number(l.boundary_km2) } : { kind: 'radius', meters: radiusM },
    projects, rates, rental, trend, transactions: { count: Number(transactions.n), available: Number(transactions.n) > 0 },
    developers, poiLists, infra, coverage, wards, nearby,
  };
}));
