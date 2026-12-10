import { route, HttpError } from '@/lib/api';
import { withDb } from '@/lib/db';
import { nearbySummary, PROJECT_LIST_SQL, projectFeature } from '@/lib/repo';

const UUID = /^[0-9a-f-]{36}$/i;
export const GET = route(async (_req, { session, params }) => {
  return withDb(session, async (c) => {
    const key = params.id;
    const p = (await c.query(`SELECT p.*, ST_X(p.geom) lon, ST_Y(p.geom) lat, ST_AsGeoJSON(p.footprint)::json footprint_geojson,
        round(ST_Area(p.footprint::geography)) footprint_sqm,
        d.name developer_name, d.slug developer_slug, d.website developer_website, d.phone developer_phone, d.email developer_email, d.is_demo developer_is_demo,
        l.name locality_name, l.slug locality_slug, l.jurisdiction locality_jurisdiction,
        s.organization source_org, s.name source_name, s.license source_license
      FROM projects p LEFT JOIN developers d ON d.id=p.developer_id LEFT JOIN localities l ON l.id=p.locality_id
      LEFT JOIN data_sources s ON s.id=p.source_id
      WHERE ${UUID.test(key) ? 'p.id=$1::uuid' : 'p.slug=$1'}`, [key])).rows[0];
    if (!p) throw new HttpError(404, 'Project not found');
    const id = p.id;
    const [towers, statusHistory, inventory, prices, documents, transactions] = await Promise.all([
      c.query(`SELECT id,name,floors,height_m,height_kind,status,verification, ST_AsGeoJSON(footprint)::json geometry FROM towers WHERE project_id=$1 ORDER BY name`, [id]),
      c.query(`SELECT h.*, s.organization source_org FROM project_status_history h LEFT JOIN data_sources s ON s.id=h.source_id WHERE project_id=$1 ORDER BY observed_on`, [id]),
      c.query(`SELECT i.*, s.organization source_org FROM inventory_observations i LEFT JOIN data_sources s ON s.id=i.source_id WHERE project_id=$1 ORDER BY observed_on`, [id]),
      c.query(`SELECT po.*, s.organization source_org FROM price_observations po LEFT JOIN data_sources s ON s.id=po.source_id WHERE subject_type='project' AND subject_id=$1 ORDER BY observed_on`, [String(id)]),
      c.query(`SELECT * FROM documents WHERE subject_type='project' AND subject_id=$1 ORDER BY created_at DESC`, [String(id)]),
      c.query(`SELECT * FROM transaction_observations WHERE project_id=$1 ORDER BY registered_on`, [id]),
    ]);
    const cparams: unknown[] = [p.lon, p.lat, id, p.category];
    const competitors = (await c.query(`${PROJECT_LIST_SQL}, LATERAL (SELECT round(ST_Distance(p.geom::geography, ST_SetSRID(ST_MakePoint($1,$2),4326)::geography)) AS meters) dist
      WHERE p.id <> $3 AND (p.visibility = 'public' OR app_is_staff()) AND ST_DWithin(p.geom::geography, ST_SetSRID(ST_MakePoint($1,$2),4326)::geography, 5000)
      ORDER BY (p.category = $4) DESC, dist.meters LIMIT 8`, cparams)).rows.map((r) => ({ ...projectFeature(r).properties, meters: haversine(Number(p.lat), Number(p.lon), Number(r.lat), Number(r.lon)), geo: r.geocode_accuracy }));
    const nearby = await nearbySummary(c, Number(p.lon), Number(p.lat));
    return { project: p, towers: towers.rows, statusHistory: statusHistory.rows, inventory: inventory.rows, prices: prices.rows, documents: documents.rows, transactions: transactions.rows, competitors, nearby };
  });
});

function haversine(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371000, toR = Math.PI / 180, dLat = (lat2 - lat1) * toR, dLon = (lon2 - lon1) * toR;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * toR) * Math.cos(lat2 * toR) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(a)));
}
