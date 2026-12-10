import { route } from '@/lib/api';
import { withDb } from '@/lib/db';
import { writeDeveloper } from '@/lib/admin';
export const POST = route(async (req, { session, ip }) => { const b = await req.json(); return withDb(session, (c) => writeDeveloper(c, session!, b, null, ip)); }, { minRole: 'data_editor' });
