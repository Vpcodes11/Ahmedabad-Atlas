import { route, fc } from '@/lib/api';
import { withDb } from '@/lib/db';

export const GET = route(async (req, { session }) => {
  const kinds = req.nextUrl.searchParams.get('kinds')?.split(',');
  return withDb(session, async (c) => {
    const rows = (await c.query(`SELECT i.id, i.kind, i.name, i.status, i.properties, i.verification, i.confidence, i.retrieved_on, i.source_published_on, i.jurisdiction,
        s.organization AS source_org, s.license, i.source_url,
        ST_AsGeoJSON(CASE WHEN GeometryType(i.geom) LIKE '%LINE%' THEN ST_Simplify(i.geom, 0.00002) ELSE i.geom END, 6)::json AS geometry
      FROM infrastructure i LEFT JOIN data_sources s ON s.id=i.source_id ${kinds ? 'WHERE i.kind = ANY($1)' : ''}`, kinds ? [kinds] : [])).rows;
    return fc(rows.map(({ geometry, ...p }) => ({ type: 'Feature', id: p.id, geometry, properties: p })));
  });
});
