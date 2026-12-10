import { route } from '@/lib/api';
import { withDb } from '@/lib/db';
export const GET = route(async (_req, { session }) => withDb(session, async (c) => (await c.query(`SELECT a.*, u.email FROM audit_logs a LEFT JOIN users u ON u.id=a.user_id ORDER BY a.id DESC LIMIT 300`)).rows), { minRole: 'admin' });
