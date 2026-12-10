// Production boot step (idempotent): run migrations, set the runtime role password, seed on first boot only.
//   DATABASE_URL_OWNER  required (owner / admin connection)
//   DATABASE_URL        optional runtime connection as atlas_app (its password is applied here)
//   SEED_DEMO=false     seed only real reference data (no demo projects/land)
import { execFileSync } from 'node:child_process';
import pg from 'pg';
import { loadEnv } from './env.mjs';
loadEnv();
const owner = process.env.DATABASE_URL_OWNER || process.env.DATABASE_URL;
if (!owner) { console.error('DATABASE_URL_OWNER is not set'); process.exit(1); }
process.env.DATABASE_URL_OWNER = owner;
const ssl = /sslmode=require|render\.com|neon\.tech|supabase/.test(owner) ? { rejectUnauthorized: false } : undefined;
const run = (args) => execFileSync('node', args, { stdio: 'inherit', env: process.env });

const c = new pg.Client({ connectionString: owner, ssl }); await c.connect();
await c.query('CREATE EXTENSION IF NOT EXISTS postgis').catch((e) => { console.error('PostGIS is required:', e.message); process.exit(1); });
await c.end();
run(['scripts/migrate.mjs']);

const c2 = new pg.Client({ connectionString: owner, ssl }); await c2.connect();
if (process.env.DATABASE_URL && process.env.DATABASE_URL !== owner) {
  const u = new URL(process.env.DATABASE_URL);
  if (u.username === 'atlas_app' && u.password) {
    await c2.query(`ALTER ROLE atlas_app LOGIN PASSWORD ${c2.escapeLiteral(decodeURIComponent(u.password))}`).catch((e) => console.warn('Could not set atlas_app password:', e.message));
  }
}
const seeded = Number((await c2.query('SELECT count(*) FROM cities')).rows[0].count) > 0;
await c2.end();
if (!seeded) run(['scripts/seed.mjs', ...(process.env.SEED_DEMO === 'false' ? ['--no-demo'] : [])]);
else console.log('Database already seeded — skipping seed.');
// Genuine research data (idempotent; skipped when the dataset hash is unchanged)
run(['scripts/ingest/load.mjs']);
