import { z } from 'zod';
import { route, HttpError } from '@/lib/api';
import { withDb, audit } from '@/lib/db';
import { writeProject, writeLand } from '@/lib/admin';
import { VER_RANK } from '@/lib/schemas';

// POST { action: 'approve'|'reject', note? } — approving a conflict applies it explicitly (human decision)
export const POST = route(async (req, { session, params, ip }) => {
  const { action, note } = z.object({ action: z.enum(['approve', 'reject']), note: z.string().max(1000).optional() }).parse(await req.json());
  return withDb(session, async (c) => {
    const s = (await c.query("SELECT * FROM submissions WHERE id=$1 AND status='pending'", [Number(params.id)])).rows[0];
    if (!s) throw new HttpError(404, 'Pending submission not found');
    let applied: unknown = null;
    if (action === 'approve' && (s.kind === 'conflict' || (s.kind === 'correction' && s.payload?.name))) {
      // Explicit reviewer approval: temporarily raise the incoming verification to the existing rank so the guard allows it,
      // but record the reviewer decision in the audit log.
      if (s.subject_type === 'project' && s.subject_id) {
        const cur = (await c.query('SELECT verification FROM projects WHERE id=$1', [s.subject_id])).rows[0];
        const payload = { ...s.payload, verification: (VER_RANK[s.payload.verification] ?? 0) < (VER_RANK[cur?.verification] ?? 0) ? cur.verification : s.payload.verification };
        applied = await writeProject(c, session!, payload, s.subject_id, `approved submission #${s.id}: ${note ?? ''}`, ip);
      } else if (s.subject_type === 'land_parcel' && s.subject_id) {
        const cur = (await c.query('SELECT verification FROM land_parcels WHERE id=$1', [s.subject_id])).rows[0];
        const payload = { ...s.payload, verification: (VER_RANK[s.payload.verification] ?? 0) < (VER_RANK[cur?.verification] ?? 0) ? cur.verification : s.payload.verification };
        applied = await writeLand(c, session!, payload, s.subject_id, `approved submission #${s.id}`, ip);
      }
    }
    await c.query('UPDATE submissions SET status=$2, reviewer_id=$3, reviewed_at=now(), note=coalesce(note,\'\') || $4 WHERE id=$1', [s.id, action === 'approve' ? 'approved' : 'rejected', session!.uid, note ? `\nReviewer: ${note}` : '']);
    await audit(c, session, `submission.${action}`, s.subject_type, s.subject_id, { submission: s.id, applied }, ip);
    return { ok: true, applied };
  });
}, { minRole: 'data_editor' });
