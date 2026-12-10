import { z } from 'zod';
import { route } from '@/lib/api';
import { withDb, audit } from '@/lib/db';
// Public corrections / new-record suggestions from signed-in users. Never applied automatically.
export const POST = route(async (req, { session, ip }) => {
  const b = z.object({ subject_type: z.enum(['project', 'land_parcel', 'locality', 'developer']), subject_id: z.string().max(80).optional(),
    kind: z.enum(['new_record', 'correction']), payload: z.record(z.string(), z.unknown()), note: z.string().max(2000).optional(), evidence_url: z.string().url().optional() }).parse(await req.json());
  return withDb(session, async (c) => {
    const r = (await c.query(`INSERT INTO submissions(submitted_by,subject_type,subject_id,kind,payload,note) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id,status`,
      [session!.uid, b.subject_type, b.subject_id ?? null, b.kind, JSON.stringify({ ...b.payload, evidence_url: b.evidence_url }), b.note ?? null])).rows[0];
    await audit(c, session, 'submission.create', b.subject_type, b.subject_id ?? null, { id: r.id }, ip);
    return r;
  });
}, { minRole: 'registered', capacity: 20 });
