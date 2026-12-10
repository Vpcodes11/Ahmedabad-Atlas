import { route, HttpError, fc } from '@/lib/api';
import { withDb } from '@/lib/db';
import { PROJECT_LIST_SQL, projectFeature } from '@/lib/repo';
export const GET = route(async (_req, { session, params }) => withDb(session, async (c) => {
  const d = (await c.query(`SELECT d.*, s.organization source_org FROM developers d LEFT JOIN data_sources s ON s.id=d.source_id WHERE d.slug=$1`, [params.slug])).rows[0];
  if (!d) throw new HttpError(404, 'Developer not found');
  const rows = (await c.query(`${PROJECT_LIST_SQL} WHERE d.slug=$1 AND (p.visibility = 'public' OR app_is_staff()) ORDER BY p.launch_date`, [params.slug])).rows;
  return { developer: d, projects: fc(rows.map(projectFeature)) };
}));
