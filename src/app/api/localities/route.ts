import { route, fc } from '@/lib/api';
import { withDb } from '@/lib/db';

export const GET = route(async (_req, { session }) => withDb(session, async (c) => {
  const rows = (await c.query(`SELECT l.id, l.slug, l.name, l.kind, l.jurisdiction, l.verification, l.confidence, l.boundary_kind,
      ST_AsGeoJSON(l.centroid)::json AS centroid, ST_AsGeoJSON(ST_SimplifyPreserveTopology(l.boundary, 0.00005))::json AS boundary,
      (SELECT count(*) FROM projects p WHERE p.locality_id=l.id AND p.visibility='public') AS projects
    FROM localities l ORDER BY l.name`)).rows;
  return {
    points: fc(rows.map((r) => ({ type: 'Feature', id: r.id, geometry: r.centroid, properties: { ...r, centroid: undefined, boundary: undefined, projects: Number(r.projects) } }))),
    boundaries: fc(rows.filter((r) => r.boundary).map((r) => ({ type: 'Feature', id: r.id, geometry: r.boundary, properties: { slug: r.slug, name: r.name, boundary_kind: r.boundary_kind } }))),
  };
}));
