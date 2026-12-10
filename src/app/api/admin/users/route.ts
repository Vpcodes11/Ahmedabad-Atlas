import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { route, HttpError } from '@/lib/api';
import { withDb, audit } from '@/lib/db';
import { ROLE_RANK } from '@/lib/auth';
const ROLES = ['super_admin', 'admin', 'data_editor', 'analyst', 'registered'] as const;
export const GET = route(async (_req, { session }) => withDb(session, async (c) => (await c.query('SELECT id,email,name,role,disabled,created_at FROM users ORDER BY id')).rows), { minRole: 'admin' });
export const POST = route(async (req, { session, ip }) => {
  const b = z.object({ email: z.string().email(), name: z.string().max(120).optional(), password: z.string().min(10), role: z.enum(ROLES) }).parse(await req.json());
  if (ROLE_RANK[b.role] >= ROLE_RANK[session!.role] && session!.role !== 'super_admin') throw new HttpError(403, 'Cannot grant a role equal to or above your own');
  const hash = await bcrypt.hash(b.password, 12);
  return withDb(session, async (c) => { const r = (await c.query('INSERT INTO users(email,name,password_hash,role) VALUES ($1,$2,$3,$4) RETURNING id,email,role', [b.email, b.name ?? null, hash, b.role])).rows[0]; await audit(c, session, 'user.create', 'user', String(r.id), { role: b.role }, ip); return r; });
}, { minRole: 'admin' });
export const PUT = route(async (req, { session, ip }) => {
  const b = z.object({ id: z.number().int(), role: z.enum(ROLES).optional(), disabled: z.boolean().optional() }).parse(await req.json());
  if (b.role && ROLE_RANK[b.role] >= ROLE_RANK[session!.role] && session!.role !== 'super_admin') throw new HttpError(403, 'Cannot grant a role equal to or above your own');
  if (b.id === session!.uid) throw new HttpError(400, 'You cannot change your own role or status');
  return withDb(session, async (c) => { await c.query('UPDATE users SET role=coalesce($2,role), disabled=coalesce($3,disabled) WHERE id=$1', [b.id, b.role ?? null, b.disabled ?? null]); await audit(c, session, 'user.update', 'user', String(b.id), b, ip); return { ok: true }; });
}, { minRole: 'admin' });
