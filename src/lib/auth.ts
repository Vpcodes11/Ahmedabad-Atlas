import 'server-only';
import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';

export type Role = 'super_admin' | 'admin' | 'data_editor' | 'analyst' | 'registered';
export interface Session { uid: number; email: string; name: string | null; role: Role }

const COOKIE = 'atlas_session';
const secret = () => {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new Error('AUTH_SECRET must be set (32+ chars)');
  return new TextEncoder().encode(s);
};

export const ROLE_RANK: Record<Role | 'anon', number> = { anon: 0, registered: 1, analyst: 2, data_editor: 3, admin: 4, super_admin: 5 };
export const canEdit = (s: Session | null) => !!s && ROLE_RANK[s.role] >= ROLE_RANK.data_editor;
export const isStaff = (s: Session | null) => !!s && ROLE_RANK[s.role] >= ROLE_RANK.analyst;
export const isAdmin = (s: Session | null) => !!s && ROLE_RANK[s.role] >= ROLE_RANK.admin;

export async function createSessionToken(s: Session) {
  return new SignJWT({ ...s }).setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime('12h').sign(secret());
}

export async function verifyToken(token: string | undefined): Promise<Session | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    return { uid: Number(payload.uid), email: String(payload.email), name: (payload.name as string) ?? null, role: payload.role as Role };
  } catch { return null; }
}

export async function getSession(): Promise<Session | null> {
  const jar = await cookies();
  return verifyToken(jar.get(COOKIE)?.value);
}

export async function setSessionCookie(token: string) {
  const jar = await cookies();
  jar.set(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 60 * 60 * 12 });
}
export async function clearSessionCookie() { (await cookies()).delete(COOKIE); }
export const SESSION_COOKIE = COOKIE;
