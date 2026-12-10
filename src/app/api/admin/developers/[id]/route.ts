import { route, HttpError } from '@/lib/api';
import { withDb } from '@/lib/db';
import { writeDeveloper } from '@/lib/admin';
export const GET = route(async (_req, { session, params }) => withDb(session, async (c) => {
  const d = (await c.query('SELECT d.*, s.code source_code FROM developers d LEFT JOIN data_sources s ON s.id=d.source_id WHERE d.id=$1', [Number(params.id)])).rows[0];
  if (!d) throw new HttpError(404, 'Not found'); return d;
}), { minRole: 'analyst' });
export const PUT = route(async (req, { session, params, ip }) => { const b = await req.json(); return withDb(session, (c) => writeDeveloper(c, session!, b, Number(params.id), ip)); }, { minRole: 'data_editor' });
