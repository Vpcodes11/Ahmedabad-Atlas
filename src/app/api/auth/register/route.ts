import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { route, HttpError } from '@/lib/api';
import { withDb, audit } from '@/lib/db';
import { createSessionToken, setSessionCookie } from '@/lib/auth';

export const POST = route(async (req, { ip }) => {
  const b = z.object({ email: z.string().email().max(200), password: z.string().min(10).max(200), name: z.string().max(120).optional() }).parse(await req.json());
  const hash = await bcrypt.hash(b.password, 12);
  const user = await withDb('auth', async (c) => {
    const exists = (await c.query('SELECT 1 FROM users WHERE lower(email)=lower($1)', [b.email])).rowCount;
    if (exists) throw new HttpError(409, 'An account with this email already exists');
    return (await c.query(`INSERT INTO users(email,name,password_hash,role) VALUES ($1,$2,$3,'registered') RETURNING id,email,name,role`, [b.email, b.name ?? null, hash])).rows[0];
  });
  const session = { uid: user.id, email: user.email, name: user.name, role: user.role };
  await setSessionCookie(await createSessionToken(session));
  await withDb(session, (c) => audit(c, session, 'auth.register', 'user', String(user.id), null, ip));
  return { user: session };
}, { bucket: 'auth', capacity: 5 });
