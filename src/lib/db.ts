import 'server-only';
import { Pool, type PoolClient, type QueryResultRow } from 'pg';
import type { Session } from './auth';

declare global { var __atlasPool: Pool | undefined; }

export const pool: Pool = globalThis.__atlasPool ?? new Pool({
  connectionString: process.env.DATABASE_URL || process.env.DATABASE_URL_OWNER,
  ssl: /sslmode=require|render\.com|neon\.tech|supabase/.test(process.env.DATABASE_URL || process.env.DATABASE_URL_OWNER || '') ? { rejectUnauthorized: false } : undefined,
  max: 10,
  idleTimeoutMillis: 30_000,
});
if (process.env.NODE_ENV !== 'production') globalThis.__atlasPool = pool;

/**
 * Runs `fn` inside a transaction with RLS context set from the session.
 * Every request goes through this, so PostgreSQL policies (db/migrations/002_security.sql) are enforced.
 */
export async function withDb<T>(session: Session | null | 'auth', fn: (c: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const role = session === 'auth' ? 'auth' : session?.role ?? 'anon';
    const uid = session && session !== 'auth' ? String(session.uid) : '';
    await client.query("SELECT set_config('app.role', $1, true), set_config('app.user_id', $2, true)", [role, uid]);
    const out = await fn(client);
    await client.query('COMMIT');
    return out;
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

export async function query<R extends QueryResultRow = any>(session: Session | null, sql: string, params: unknown[] = []): Promise<R[]> {
  return withDb(session, async (c) => (await c.query<R>(sql, params)).rows);
}

export async function audit(c: PoolClient, session: Session | null, action: string, subjectType: string | null, subjectId: string | null, detail: unknown, ip?: string | null) {
  await c.query('INSERT INTO audit_logs(user_id,action,subject_type,subject_id,detail,ip) VALUES ($1,$2,$3,$4,$5,$6)',
    [session?.uid ?? null, action, subjectType, subjectId, JSON.stringify(detail ?? null), ip ?? null]);
}
