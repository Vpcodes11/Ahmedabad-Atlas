import { route, parseBbox, fc } from '@/lib/api';
import { withDb } from '@/lib/db';
import { paramsToFilters } from '@/lib/shared/filters';
import { PROJECT_LIST_SQL, projectWhere, projectFeature } from '@/lib/repo';

// GET /api/projects?bbox=minLon,minLat,maxLon,maxLat&<filters>&limit=
export const GET = route(async (req, { session }) => {
  const sp = req.nextUrl.searchParams;
  const f = paramsToFilters(sp);
  const bbox = parseBbox(sp.get('bbox'));
  const limit = Math.min(Number(sp.get('limit') ?? 5000), 10000);
  const params: unknown[] = [];
  const where = projectWhere(f, bbox, params);
  const rows = await withDb(session, async (c) => (await c.query(`${PROJECT_LIST_SQL} WHERE ${where} ORDER BY p.is_demo, p.name LIMIT ${limit}`, params)).rows);
  return { ...fc(rows.map(projectFeature)), meta: { count: rows.length, limited: rows.length === limit, demoCount: rows.filter((r) => r.is_demo).length } };
});
