import { route, HttpError } from '@/lib/api';
import { withDb, audit } from '@/lib/db';
import { writeLand } from '@/lib/admin';
import { snapshot } from '@/lib/repo';
export const GET = route(async (_req, { session, params }) => withDb(session, async (c) => {
  const p = (await c.query(`SELECT lp.*, ST_AsGeoJSON(lp.geom)::json geometry, ST_X(centroid) lon, ST_Y(centroid) lat, l.slug locality_slug, s.code source_code,
      (SELECT row_to_json(ll) FROM land_listings ll WHERE parcel_id=lp.id ORDER BY created_at DESC LIMIT 1) listing
    FROM land_parcels lp LEFT JOIN localities l ON l.id=lp.locality_id LEFT JOIN data_sources s ON s.id=lp.source_id WHERE lp.id=$1`, [params.id])).rows[0];
  if (!p) throw new HttpError(404, 'Not found');
  delete p.geom; delete p.centroid;
  const versions = (await c.query(`SELECT id, version, change_note, changed_at FROM record_versions WHERE subject_type='land_parcels' AND subject_id=$1 ORDER BY id DESC`, [params.id])).rows;
  return { parcel: p, versions };
}), { minRole: 'analyst' });
export const PUT = route(async (req, { session, params, ip }) => { const b = await req.json(); return withDb(session, (c) => writeLand(c, session!, b, params.id, b.change_note || 'admin edit', ip)); }, { minRole: 'data_editor' });
export const DELETE = route(async (_req, { session, params, ip }) => withDb(session, async (c) => {
  await snapshot(c, 'land_parcels', params.id, session!.uid, 'archived');
  await c.query("UPDATE land_parcels SET visibility='archived', version=version+1, updated_at=now() WHERE id=$1", [params.id]);
  await audit(c, session, 'land.archive', 'land_parcel', params.id, null, ip);
  return { archived: true };
}), { minRole: 'data_editor' });
