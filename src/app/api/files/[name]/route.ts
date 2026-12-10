import path from 'node:path';
import fs from 'node:fs/promises';
import { route, HttpError } from '@/lib/api';
const MIME: Record<string, string> = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', pdf: 'application/pdf' };
export const GET = route(async (_req, { params }) => {
  const name = String(params.name ?? '');
  if (!/^[0-9a-f-]{36}\.(jpg|png|webp|pdf)$/.test(name)) throw new HttpError(404, 'Not found');
  const buf = await fs.readFile(path.join(path.resolve(process.env.UPLOAD_DIR ?? './storage/uploads'), name)).catch(() => null);
  if (!buf) throw new HttpError(404, 'Not found');
  return new Response(new Uint8Array(buf), { headers: { 'Content-Type': MIME[name.split('.').pop()!], 'Cache-Control': 'private, max-age=3600', 'Content-Security-Policy': "default-src 'none'", 'X-Content-Type-Options': 'nosniff' } });
});
