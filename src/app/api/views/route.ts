import { z } from 'zod';
import { route } from '@/lib/api';
import { withDb } from '@/lib/db';
export const GET = route(async (_req, { session }) => withDb(session, async (c) => (await c.query('SELECT * FROM map_views WHERE user_id=$1 ORDER BY created_at DESC', [session!.uid])).rows), { minRole: 'registered' });
export const POST = route(async (req, { session }) => {
  const b = z.object({ name: z.string().min(1).max(120), state: z.record(z.string(), z.unknown()) }).parse(await req.json());
  return withDb(session, async (c) => (await c.query('INSERT INTO map_views(user_id,name,state) VALUES ($1,$2,$3) RETURNING *', [session!.uid, b.name, JSON.stringify(b.state)])).rows[0]);
}, { minRole: 'registered' });
