import { route } from '@/lib/api';
import { withDb } from '@/lib/db';
export const GET = route(async (req, { session }) => withDb(session, async (c) => (await c.query(`SELECT s.*, u.email submitted_by_email FROM submissions s LEFT JOIN users u ON u.id=s.submitted_by
  WHERE ($1::text IS NULL OR s.status=$1) ORDER BY s.created_at DESC LIMIT 200`, [req.nextUrl.searchParams.get('status')])).rows), { minRole: 'data_editor' });
