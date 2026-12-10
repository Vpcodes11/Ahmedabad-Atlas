import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { ZodError } from 'zod';
import { getSession, type Session, ROLE_RANK, type Role } from './auth';

// ---- simple in-memory token-bucket rate limiter (per IP + bucket). Replace with Redis for multi-instance.
const buckets = new Map<string, { tokens: number; ts: number }>();
export function rateLimit(key: string, capacity = 120, refillPerSec = 2): boolean {
  const now = Date.now();
  const b = buckets.get(key) ?? { tokens: capacity, ts: now };
  b.tokens = Math.min(capacity, b.tokens + ((now - b.ts) / 1000) * refillPerSec);
  b.ts = now;
  if (b.tokens < 1) { buckets.set(key, b); return false; }
  b.tokens -= 1; buckets.set(key, b);
  if (buckets.size > 50_000) buckets.clear();
  return true;
}

export const clientIp = (req: NextRequest) => req.headers.get('x-forwarded-for')?.split(',')[0].trim() || req.headers.get('x-real-ip') || 'local';

export class HttpError extends Error { constructor(public status: number, message: string, public detail?: unknown) { super(message); } }

type Handler = (req: NextRequest, ctx: { session: Session | null; params: Record<string, string>; ip: string }) => Promise<Response | unknown>;

export function route(handler: Handler, opts: { minRole?: Role; bucket?: string; capacity?: number } = {}) {
  return async (req: NextRequest, ctx: { params: Promise<Record<string, string>> }) => {
    const ip = clientIp(req);
    const bucket = opts.bucket ?? (req.method === 'GET' ? 'read' : 'write');
    if (!rateLimit(`${bucket}:${ip}`, opts.capacity ?? (bucket === 'read' ? 240 : bucket === 'auth' ? 10 : 60), bucket === 'auth' ? 0.1 : 2))
      return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
    try {
      const session = await getSession();
      if (opts.minRole && (!session || ROLE_RANK[session.role] < ROLE_RANK[opts.minRole]))
        return NextResponse.json({ error: session ? 'Forbidden' : 'Authentication required' }, { status: session ? 403 : 401 });
      const params = ctx?.params ? await ctx.params : {};
      const out = await handler(req, { session, params, ip });
      return out instanceof Response ? out : NextResponse.json(out);
    } catch (e) {
      if (e instanceof HttpError) return NextResponse.json({ error: e.message, detail: e.detail }, { status: e.status });
      if (e instanceof ZodError) return NextResponse.json({ error: 'Validation failed', issues: e.issues }, { status: 400 });
      console.error('[api]', req.method, req.nextUrl.pathname, e);
      return NextResponse.json({ error: 'Internal error' }, { status: 500 });
    }
  };
}

export function parseBbox(v: string | null): [number, number, number, number] | null {
  if (!v) return null;
  const p = v.split(',').map(Number);
  if (p.length !== 4 || p.some((n) => !Number.isFinite(n))) throw new HttpError(400, 'bbox must be minLon,minLat,maxLon,maxLat');
  return p as [number, number, number, number];
}

export const fc = (features: unknown[]) => ({ type: 'FeatureCollection', features });
