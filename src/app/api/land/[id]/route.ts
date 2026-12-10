import { route, HttpError } from '@/lib/api';
import { withDb } from '@/lib/db';
import { nearbySummary } from '@/lib/repo';

export const GET = route(async (_req, { session, params }) => withDb(session, async (c) => {
  if (!/^[0-9a-f-]{36}$/i.test(params.id)) throw new HttpError(400, 'Invalid id');
  const p = (await c.query(`SELECT lp.*, ST_AsGeoJSON(lp.geom)::json geometry, ST_X(lp.centroid) lon, ST_Y(lp.centroid) lat,
      round(ST_Perimeter(lp.geom::geography)) perimeter_m, l.name locality, l.slug locality_slug, l.jurisdiction, s.organization source_org
    FROM land_parcels lp LEFT JOIN localities l ON l.id=lp.locality_id LEFT JOIN data_sources s ON s.id=lp.source_id WHERE lp.id=$1`, [params.id])).rows[0];
  if (!p) throw new HttpError(404, 'Parcel not found');
  delete p.geom; delete p.centroid;
  const listings = (await c.query('SELECT * FROM land_listings WHERE parcel_id=$1 ORDER BY created_at DESC', [params.id])).rows;
  const nearbyRates = (await c.query(`SELECT ll.rate, ll.rate_unit, ll.status, lp.land_use, lp.is_demo, round(ST_Distance(lp.centroid::geography, ST_SetSRID(ST_MakePoint($1,$2),4326)::geography)) meters, lp.id
    FROM land_listings ll JOIN land_parcels lp ON lp.id=ll.parcel_id
    WHERE lp.id <> $3 AND ST_DWithin(lp.centroid::geography, ST_SetSRID(ST_MakePoint($1,$2),4326)::geography, 10000) ORDER BY meters LIMIT 10`, [p.lon, p.lat, params.id])).rows;
  const nearbyProjects = (await c.query(`SELECT id, name, status, category, is_demo, round(ST_Distance(geom::geography, ST_SetSRID(ST_MakePoint($1,$2),4326)::geography)) meters
    FROM projects WHERE (visibility = 'public' OR app_is_staff()) AND ST_DWithin(geom::geography, ST_SetSRID(ST_MakePoint($1,$2),4326)::geography, 3000) ORDER BY meters LIMIT 10`, [p.lon, p.lat])).rows;
  const documents = (await c.query(`SELECT * FROM documents WHERE subject_type='land_parcel' AND subject_id=$1`, [params.id])).rows;
  const nearby = await nearbySummary(c, Number(p.lon), Number(p.lat));
  return { parcel: p, listings, nearbyRates, nearbyProjects, documents, nearby };
}));
