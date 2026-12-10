import { route, HttpError } from '@/lib/api';
import { withDb, audit } from '@/lib/db';
import { writeProject } from '@/lib/admin';
import { snapshot } from '@/lib/repo';

export const GET = route(async (_req, { session, params }) => withDb(session, async (c) => {
  const p = (await c.query(`SELECT p.*, ST_X(geom) lon, ST_Y(geom) lat, ST_AsGeoJSON(footprint)::json footprint_geojson, d.slug developer_slug, l.slug locality_slug, s.code source_code
    FROM projects p LEFT JOIN developers d ON d.id=p.developer_id LEFT JOIN localities l ON l.id=p.locality_id LEFT JOIN data_sources s ON s.id=p.source_id WHERE p.id=$1`, [params.id])).rows[0];
  if (!p) throw new HttpError(404, 'Not found');
  delete p.geom; delete p.footprint;
  const versions = (await c.query(`SELECT v.id, v.version, v.change_note, v.changed_at, u.email FROM record_versions v LEFT JOIN users u ON u.id=v.changed_by WHERE subject_type='projects' AND subject_id=$1 ORDER BY v.id DESC`, [params.id])).rows;
  return { project: p, versions };
}), { minRole: 'analyst' });

export const PUT = route(async (req, { session, params, ip }) => {
  const body = await req.json();
  return withDb(session, (c) => writeProject(c, session!, body, params.id, body.change_note || 'admin edit', ip));
}, { minRole: 'data_editor' });

// Archive (soft delete). Hard delete is intentionally not exposed.
export const DELETE = route(async (_req, { session, params, ip }) => withDb(session, async (c) => {
  await snapshot(c, 'projects', params.id, session!.uid, 'archived');
  const r = await c.query("UPDATE projects SET visibility='archived', version=version+1, updated_at=now() WHERE id=$1", [params.id]);
  if (!r.rowCount) throw new HttpError(404, 'Not found');
  await audit(c, session, 'project.archive', 'project', params.id, null, ip);
  return { archived: true };
}), { minRole: 'data_editor' });
