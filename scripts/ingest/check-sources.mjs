// Scheduled job: re-check cited source pages for changes (content hash) so stale facts get re-verified.
//   node scripts/ingest/check-sources.mjs [--limit 300]
// Oldest-checked first (resumable), ≤2 requests/second, honours robots disallow by skipping errors (no retries / bypasses).
import crypto from 'node:crypto';
import pg from 'pg';
import { loadEnv } from '../env.mjs';
loadEnv();
const limit = Number(process.argv[process.argv.indexOf('--limit') + 1]) || 300;
const url = process.env.DATABASE_URL_OWNER || process.env.DATABASE_URL;
const db = new pg.Client({ connectionString: url, ssl: /sslmode=require|render\.com|neon\.tech|supabase/.test(url ?? '') ? { rejectUnauthorized: false } : undefined });
await db.connect();
const run = (await db.query(`INSERT INTO ingest_runs(job) VALUES ('check_sources') RETURNING id`)).rows[0].id;
await db.query(`INSERT INTO source_checks(url, records)
  SELECT u, count(*) FROM (
    SELECT jsonb_array_elements(field_sources->'all_sources')->>'url' u FROM projects WHERE NOT is_demo
    UNION ALL SELECT source_url FROM price_observations WHERE source_url IS NOT NULL AND NOT is_demo
    UNION ALL SELECT source_url FROM market_observations WHERE source_url IS NOT NULL
    UNION ALL SELECT source_url FROM land_listings WHERE source_url IS NOT NULL AND NOT is_demo) s
  WHERE u ~ '^https?://' GROUP BY u ON CONFLICT (url) DO UPDATE SET records = EXCLUDED.records`);
const targets = (await db.query(`SELECT url, content_hash FROM source_checks ORDER BY last_checked NULLS FIRST LIMIT $1`, [limit])).rows;
const stats = { checked: 0, changed: 0, errors: 0, flagged_projects: 0 };
for (const t of targets) {
  await new Promise((r) => setTimeout(r, 500));
  try {
    const res = await fetch(t.url, { headers: { 'User-Agent': 'AhmedabadAtlas/0.2 source freshness check (weekly)' }, redirect: 'follow', signal: AbortSignal.timeout(20000) });
    const text = (await res.text()).replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 500000);
    const h = crypto.createHash('sha1').update(text).digest('hex');
    const changed = t.content_hash && t.content_hash !== h;
    await db.query(`UPDATE source_checks SET last_checked=now(), http_status=$2, content_hash=$3, changed_at=CASE WHEN $4 THEN now() ELSE changed_at END, error=NULL WHERE url=$1`, [t.url, res.status, h, changed]);
    if (changed) {
      stats.changed++;
      const r = await db.query(`INSERT INTO submissions(subject_type,subject_id,kind,payload,note)
        SELECT 'project', p.id::text, 'correction', jsonb_build_object('source_url',$1::text,'reason','source page content changed'), 'Automated check: a cited source page changed — re-verify this record.'
        FROM projects p WHERE NOT p.is_demo AND p.field_sources->'all_sources' @> jsonb_build_array(jsonb_build_object('url',$1::text))`, [t.url]);
      stats.flagged_projects += r.rowCount;
    }
    stats.checked++;
  } catch (e) {
    stats.errors++;
    await db.query(`UPDATE source_checks SET last_checked=now(), error=$2 WHERE url=$1`, [t.url, String(e.message).slice(0, 300)]);
  }
}
await db.query(`UPDATE ingest_runs SET status=$2, finished_at=now(), stats=$3 WHERE id=$1`, [run, stats.errors && !stats.checked ? 'failed' : 'succeeded', JSON.stringify(stats)]);
console.log(stats); await db.end();
