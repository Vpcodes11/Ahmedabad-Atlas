import { z } from 'zod';
import { route } from '@/lib/api';
import { withDb } from '@/lib/db';

const Body = z.object({ subject_type: z.enum(['project', 'land_parcel', 'locality']), subject_id: z.string().min(1).max(80), note: z.string().max(500).optional() });
export const GET = route(async (_req, { session }) => withDb(session, async (c) => (await c.query(`SELECT s.*,
    CASE s.subject_type WHEN 'project' THEN (SELECT name FROM projects WHERE id::text=s.subject_id)
      WHEN 'locality' THEN (SELECT name FROM localities WHERE slug=s.subject_id)
      ELSE (SELECT concat_ws(' · ','Survey '||survey_no, village) FROM land_parcels WHERE id::text=s.subject_id) END AS title
  FROM saved_items s WHERE user_id=$1 ORDER BY created_at DESC`, [session!.uid])).rows), { minRole: 'registered' });
export const POST = route(async (req, { session }) => {
  const b = Body.parse(await req.json());
  return withDb(session, async (c) => (await c.query(`INSERT INTO saved_items(user_id,subject_type,subject_id,note) VALUES ($1,$2,$3,$4)
    ON CONFLICT (user_id,subject_type,subject_id) DO UPDATE SET note=EXCLUDED.note RETURNING *`, [session!.uid, b.subject_type, b.subject_id, b.note ?? null])).rows[0]);
}, { minRole: 'registered' });
export const DELETE = route(async (req, { session }) => {
  const sp = req.nextUrl.searchParams;
  return withDb(session, async (c) => ({ deleted: (await c.query('DELETE FROM saved_items WHERE user_id=$1 AND subject_type=$2 AND subject_id=$3', [session!.uid, sp.get('subject_type'), sp.get('subject_id')])).rowCount }));
}, { minRole: 'registered' });
