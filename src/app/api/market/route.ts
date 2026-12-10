import { route } from '@/lib/api';
import { withDb } from '@/lib/db';
// Published market statistics, grouped by metric. Values are shown at the publisher's own geography and definition.
export const GET = route(async (req, { session }) => withDb(session, async (c) => {
  const geo = req.nextUrl.searchParams.get('geography');
  const rows = (await c.query(`SELECT id, geography, metric, definition, value, value_min, value_max, unit, period, period_start, publisher, published_on, source_url, source_name, extra
    FROM market_observations WHERE ($1::text IS NULL OR geography ILIKE $1) ORDER BY metric, period_start NULLS LAST, period`, [geo])).rows;
  const groups: Record<string, any[]> = {};
  for (const r of rows) (groups[`${r.metric} · ${r.geography}`] ??= []).push(r);
  return { count: rows.length, groups: Object.entries(groups).map(([k, v]) => ({ key: k, metric: v[0].metric, geography: v[0].geography, unit: v[0].unit, rows: v })).sort((a, b) => b.rows.length - a.rows.length) };
}));
