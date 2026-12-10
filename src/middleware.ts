import { NextResponse, type NextRequest } from 'next/server';
import { jwtVerify } from 'jose';

// Protects /admin pages at the edge. API routes enforce roles themselves (and the DB enforces RLS).
export async function middleware(req: NextRequest) {
  const token = req.cookies.get('atlas_session')?.value;
  let role: string | null = null;
  if (token && process.env.AUTH_SECRET) {
    try { role = String((await jwtVerify(token, new TextEncoder().encode(process.env.AUTH_SECRET))).payload.role); } catch { role = null; }
  }
  if (!role || !['super_admin', 'admin', 'data_editor', 'analyst'].includes(role)) {
    const url = req.nextUrl.clone(); url.pathname = '/login'; url.searchParams.set('next', req.nextUrl.pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}
export const config = { matcher: ['/admin/:path*'] };
