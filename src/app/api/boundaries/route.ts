import { route, fc } from '@/lib/api';
import { withDb } from '@/lib/db';

// GET /api/boundaries?kind=ward|municipal_limit|tp_scheme|...
export const GET = route(async (req, { session }) => {
  const kind = req.nextUrl.searchParams.get('kind') ?? 'ward';
  return withDb(session, async (c) => {
    const rows = (await c.query(`SELECT b.id, b.kind, b.code, b.name, b.jurisdiction, b.verification, b.confidence, b.notes, b.retrieved_on, b.source_published_on,
        s.organization AS source_org, s.license, b.source_url,
        round((ST_Area(b.geom::geography)/1e6)::numeric, 2) AS area_km2,
        ST_AsGeoJSON(ST_SimplifyPreserveTopology(b.geom, 0.00003), 6)::json AS geometry
      FROM admin_boundaries b LEFT JOIN data_sources s ON s.id=b.source_id WHERE b.kind=$1 ORDER BY b.code NULLS LAST, b.name`, [kind])).rows;
    return fc(rows.map(({ geometry, ...p }) => ({ type: 'Feature', id: p.id, geometry, properties: p })));
  });
});
