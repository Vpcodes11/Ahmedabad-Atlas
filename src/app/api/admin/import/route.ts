import { route, HttpError } from '@/lib/api';
import { withDb, audit } from '@/lib/db';
import { parseFile, previewImport, TARGETS, type ImportTarget } from '@/lib/importer';

// POST multipart: target, file  -> creates a preview batch with a row-level validation report (nothing is published yet)
export const POST = route(async (req, { session, ip }) => {
  const form = await req.formData();
  const target = String(form.get('target')) as ImportTarget;
  const file = form.get('file');
  if (!TARGETS.includes(target)) throw new HttpError(400, `target must be one of ${TARGETS.join(', ')}`);
  if (!(file instanceof File)) throw new HttpError(400, 'file required');
  if (file.size > 15 * 1024 * 1024) throw new HttpError(413, 'File too large (15 MB max)');
  let rows: Record<string, unknown>[];
  try { rows = parseFile(file.name, Buffer.from(await file.arrayBuffer())); } catch (e: any) { throw new HttpError(400, `Could not parse file: ${e.message}`); }
  if (!rows.length) throw new HttpError(400, 'No rows found');
  if (rows.length > 5000) throw new HttpError(400, 'Max 5,000 rows per batch');
  return withDb(session, async (c) => {
    const report = await previewImport(c, target, rows);
    const summary = report.reduce((a: any, r) => { a[r.action] = (a[r.action] ?? 0) + 1; return a; }, {});
    const b = await c.query(`INSERT INTO import_batches(user_id,target,filename,rows,report) VALUES ($1,$2,$3,$4,$5) RETURNING id`,
      [session!.uid, target, file.name, JSON.stringify(rows), JSON.stringify({ rows: report.map(({ data, ...r }) => r), summary })]);
    await audit(c, session, 'import.preview', 'import_batch', String(b.rows[0].id), { target, file: file.name, summary }, ip);
    return { batchId: b.rows[0].id, target, total: rows.length, summary, rows: report.map(({ data, ...r }) => r) };
  });
}, { minRole: 'data_editor', capacity: 20 });

export const GET = route(async (_req, { session }) => withDb(session, async (c) => (await c.query(`SELECT b.id, b.target, b.filename, b.status, b.created_at, b.committed_at, b.report->'summary' summary, b.report->'results' results, u.email
  FROM import_batches b LEFT JOIN users u ON u.id=b.user_id ORDER BY b.id DESC LIMIT 50`)).rows), { minRole: 'data_editor' });
