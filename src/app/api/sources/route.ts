import { route } from '@/lib/api';
import { withDb } from '@/lib/db';
export const GET = route(async (_req, { session }) => withDb(session, async (c) => (await c.query('SELECT * FROM data_sources ORDER BY status, organization')).rows));
