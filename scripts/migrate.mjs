// Applies db/migrations/*.sql in order, once each. Uses the OWNER connection (DATABASE_URL_OWNER).
import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { loadEnv } from './env.mjs';
loadEnv();

const client = new pg.Client({ connectionString: process.env.DATABASE_URL_OWNER, ssl: /sslmode=require|render\.com|neon\.tech|supabase/.test(process.env.DATABASE_URL_OWNER ?? '') ? { rejectUnauthorized: false } : undefined });
await client.connect();
await client.query('CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())');
const dir = path.resolve('db/migrations');
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
for (const f of files) {
  const { rowCount } = await client.query('SELECT 1 FROM schema_migrations WHERE name=$1', [f]);
  if (rowCount) { console.log('skip', f); continue; }
  const sql = fs.readFileSync(path.join(dir, f), 'utf8');
  await client.query('BEGIN');
  try {
    await client.query(sql);
    await client.query('INSERT INTO schema_migrations(name) VALUES ($1) ON CONFLICT DO NOTHING', [f]);
    await client.query('COMMIT');
    console.log('applied', f);
  } catch (e) {
    await client.query('ROLLBACK');
    console.error('FAILED', f, e.message);
    process.exit(1);
  }
}
await client.end();
