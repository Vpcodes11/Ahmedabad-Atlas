import { z } from 'zod';
import { route } from '@/lib/api';
import { withDb, audit } from '@/lib/db';
import { commitImport } from '@/lib/importer';
export const POST = route(async (req, { session, params, ip }) => {
  const { action } = z.object({ action: z.enum(['commit', 'discard']) }).parse(await req.json());
  return withDb(session, async (c) => {
    if (action === 'discard') { await c.query("UPDATE import_batches SET status='discarded' WHERE id=$1 AND status='preview'", [Number(params.id)]); await audit(c, session, 'import.discard', 'import_batch', params.id, null, ip); return { discarded: true }; }
    return { results: await commitImport(c, session!, Number(params.id), ip) };
  });
}, { minRole: 'data_editor' });
