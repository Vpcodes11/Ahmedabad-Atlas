import { route, HttpError } from '@/lib/api';
import { withDb } from '@/lib/db';
import { toCSV, toKML } from '@/lib/export';
import { paramsToFilters } from '@/lib/shared/filters';
import { PROJECT_LIST_SQL, projectWhere } from '@/lib/repo';

// GET /api/export?type=projects|land|localities|drawn&format=csv|geojson|kml&ids=a,b&<filters>
export const GET = route(async (req, { session }) => {
  const sp = req.nextUrl.searchParams;
  const type = sp.get('type') ?? 'projects';
  const format = sp.get('format') ?? 'csv';
  if (!['csv', 'geojson', 'kml'].includes(format)) throw new HttpError(400, 'format must be csv|geojson|kml');
  const ids = sp.get('ids')?.split(',').filter((s) => /^[0-9a-f-]{36}$/i.test(s));
  const rows = await withDb(session, async (c) => {
    if (type === 'projects') {
      const params: unknown[] = [];
      let where = projectWhere(paramsToFilters(sp), null, params);
      if (ids?.length) { params.push(ids); where += ` AND p.id = ANY($${params.length}::uuid[])`; }
      return (await c.query(`${PROJECT_LIST_SQL} WHERE ${where} LIMIT 10000`, params)).rows.map((r) => ({
        id: r.id, name: r.name, is_demo: r.is_demo, developer: r.developer_name, locality: r.locality_name, category: r.category, status: r.status,
        rera_number: r.rera_number, total_units: r.total_units, configurations: (r.configurations || []).join(' / '),
        asking_rate: r.asking_rate, asking_rate_unit: r.asking_rate_unit, asking_area_basis: r.asking_basis, asking_observed_on: r.asking_on,
        available_units: r.available_units, inventory_kind: r.inventory_kind, inventory_observed_on: r.inventory_on,
        verification: r.verification, confidence: r.confidence, lon: r.lon, lat: r.lat,
      }));
    }
    if (type === 'land') {
      return (await c.query(`SELECT lp.id, lp.is_demo, lp.survey_no, lp.block_no, lp.tp_scheme, lp.original_plot_no, lp.final_plot_no, lp.village, l.name locality,
          round(lp.area_sqm) area_sqm, round(lp.area_sqm*1.19599) area_sqyd, lp.land_use, lp.zoning, lp.na_status, lp.fsi, lp.road_width_m, lp.road_frontage_m, lp.corner_plot,
          ll.status listing_status, ll.asking_price, ll.rate, ll.rate_unit, lp.verification, lp.confidence, lp.boundary_kind,
          ST_AsGeoJSON(coalesce(lp.geom, lp.centroid))::json geometry, ST_X(lp.centroid) lon, ST_Y(lp.centroid) lat
        FROM land_parcels lp LEFT JOIN localities l ON l.id=lp.locality_id LEFT JOIN LATERAL (SELECT * FROM land_listings WHERE parcel_id=lp.id ORDER BY created_at DESC LIMIT 1) ll ON true
        WHERE (lp.visibility = 'public' OR app_is_staff()) ${ids?.length ? 'AND lp.id = ANY($1::uuid[])' : ''} LIMIT 10000`, ids?.length ? [ids] : [])).rows;
    }
    if (type === 'localities') {
      return (await c.query(`SELECT slug, name, kind, jurisdiction, jurisdiction_note, verification, confidence, boundary_kind, ST_X(centroid) lon, ST_Y(centroid) lat, ST_AsGeoJSON(coalesce(boundary, centroid))::json geometry FROM localities ORDER BY name`)).rows;
    }
    throw new HttpError(400, 'type must be projects|land|localities');
  });
  const stamp = new Date().toISOString().slice(0, 10);
  const fname = `ahmedabad-atlas-${type}-${stamp}.${format === 'geojson' ? 'geojson' : format}`;
  const headers = { 'Content-Disposition': `attachment; filename="${fname}"` };
  const toGeo = () => ({ type: 'FeatureCollection', features: rows.map(({ geometry, ...p }: any) => ({ type: 'Feature', geometry: geometry ?? { type: 'Point', coordinates: [Number(p.lon), Number(p.lat)] }, properties: { ...p, description: `${p.is_demo ? 'DEMO RECORD — ' : ''}verification: ${p.verification}` } })) });
  if (format === 'csv') return new Response(toCSV(rows.map(({ geometry, ...r }: any) => r)), { headers: { ...headers, 'Content-Type': 'text/csv; charset=utf-8' } });
  if (format === 'geojson') return new Response(JSON.stringify(toGeo()), { headers: { ...headers, 'Content-Type': 'application/geo+json' } });
  return new Response(toKML(toGeo(), `Ahmedabad Atlas ${type}`), { headers: { ...headers, 'Content-Type': 'application/vnd.google-earth.kml+xml' } });
});

// POST /api/export  { format: 'kml'|'geojson', geojson }  — converts client-drawn geometry (no DB access)
export const POST = route(async (req) => {
  const body = await req.json();
  if (!body?.geojson || body.geojson.type !== 'FeatureCollection' || JSON.stringify(body.geojson).length > 2_000_000) throw new HttpError(400, 'FeatureCollection required (≤2 MB)');
  if (body.format === 'kml') return new Response(toKML(body.geojson, 'Ahmedabad Atlas drawing'), { headers: { 'Content-Type': 'application/vnd.google-earth.kml+xml', 'Content-Disposition': 'attachment; filename="drawing.kml"' } });
  return new Response(JSON.stringify(body.geojson), { headers: { 'Content-Type': 'application/geo+json', 'Content-Disposition': 'attachment; filename="drawing.geojson"' } });
}, { bucket: 'read' });
