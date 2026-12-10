import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { route, HttpError } from '@/lib/api';
import { withDb, audit } from '@/lib/db';
import { createSessionToken, setSessionCookie } from '@/lib/auth';

export const POST = route(async (req, { ip }) => {
  const { email, password } = z.object({ email: z.string().email().max(200), password: z.string().min(1).max(200) }).parse(await req.json());
  const user = await withDb('auth', async (c) => (await c.query('SELECT * FROM users WHERE lower(email)=lower($1) AND NOT disabled', [email])).rows[0]);
  const ok = user ? await bcrypt.compare(password, user.password_hash) : await bcrypt.compare(password, '$2a$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinva');
  if (!user || !ok) {
    await withDb(null, (c) => audit(c, null, 'auth.login_failed', 'user', null, { email }, ip));
    throw new HttpError(401, 'Invalid email or password');
  }
  const session = { uid: user.id, email: user.email, name: user.name, role: user.role };
  await setSessionCookie(await createSessionToken(session));
  await withDb(session, (c) => audit(c, session, 'auth.login', 'user', String(user.id), null, ip));
  return { user: session };
}, { bucket: 'auth', capacity: 10 });
