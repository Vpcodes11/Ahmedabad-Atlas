import path from 'node:path';
import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import { route, HttpError } from '@/lib/api';
import { withDb, audit } from '@/lib/db';

// Secure document/image upload: allow-listed MIME + magic-byte check, random filenames, size cap, stored outside /public.
const ALLOWED: Record<string, { ext: string; magic: (b: Buffer) => boolean }> = {
  'image/jpeg': { ext: 'jpg', magic: (b) => b[0] === 0xff && b[1] === 0xd8 },
  'image/png': { ext: 'png', magic: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  'image/webp': { ext: 'webp', magic: (b) => b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP' },
  'application/pdf': { ext: 'pdf', magic: (b) => b.subarray(0, 5).toString() === '%PDF-' },
};
const KINDS = ['image', 'rendering', 'construction_photo', 'brochure', 'floorplan', 'masterplan', 'approved_plan', 'registration', 'other'];

export const POST = route(async (req, { session, ip }) => {
  const form = await req.formData();
  const file = form.get('file'); const subjectType = String(form.get('subject_type') ?? ''); const subjectId = String(form.get('subject_id') ?? '');
  const kind = String(form.get('kind') ?? 'other'); const title = String(form.get('title') ?? '').slice(0, 200);
  if (!(file instanceof File)) throw new HttpError(400, 'file required');
  if (!['project', 'land_parcel', 'developer'].includes(subjectType) || !subjectId) throw new HttpError(400, 'subject_type and subject_id required');
  if (!KINDS.includes(kind)) throw new HttpError(400, 'invalid kind');
  const max = Number(process.env.UPLOAD_MAX_MB ?? 20) * 1024 * 1024;
  if (file.size > max) throw new HttpError(413, 'File too large');
  const spec = ALLOWED[file.type];
  const buf = Buffer.from(await file.arrayBuffer());
  if (!spec || !spec.magic(buf)) throw new HttpError(415, 'Only JPEG, PNG, WebP and PDF files are accepted');
  const name = `${crypto.randomUUID()}.${spec.ext}`;
  const dir = path.resolve(process.env.UPLOAD_DIR ?? './storage/uploads');
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, name), buf);
  return withDb(session, async (c) => {
    const r = (await c.query(`INSERT INTO documents(subject_type,subject_id,kind,title,storage_path,url,mime,size_bytes,uploaded_by,verification) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'user_submitted') RETURNING *`,
      [subjectType, subjectId, kind, title || file.name, name, `/api/files/${name}`, file.type, file.size, session!.uid])).rows[0];
    await audit(c, session, 'document.upload', subjectType, subjectId, { id: r.id, kind }, ip);
    return r;
  });
}, { minRole: 'data_editor', capacity: 30 });
