import { route, fc } from '@/lib/api';
import { withDb } from '@/lib/db';
import { writeProject } from '@/lib/admin';
import { PROJECT_LIST_SQL, projectFeature } from '@/lib/repo';

export const GET = route(async (req, { session }) => withDb(session, async (c) => {
  const q = req.nextUrl.searchParams.get('q');
  const rows = (await c.query(`${PROJECT_LIST_SQL} WHERE ($1::text IS NULL OR p.name ILIKE '%'||$1||'%' OR p.rera_number ILIKE '%'||$1||'%') ORDER BY p.updated_at DESC LIMIT 500`, [q])).rows;
  return fc(rows.map(projectFeature));
}), { minRole: 'analyst' });
export const POST = route(async (req, { session, ip }) => {
  const body = await req.json();
  return withDb(session, (c) => writeProject(c, session!, body, null, 'created in admin', ip));
}, { minRole: 'data_editor' });
