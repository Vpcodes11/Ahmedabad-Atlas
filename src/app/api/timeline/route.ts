import { route } from '@/lib/api';
import { withDb } from '@/lib/db';
export const GET = route(async (req, { session }) => withDb(session, async (c) => {
  const includeDemo = req.nextUrl.searchParams.get('includeDemo') !== '0';
  const rows = (await c.query(`WITH y AS (SELECT generate_series(2010, extract(year from now())::int + 3) yr)
    SELECT y.yr,
      (SELECT count(*) FROM projects WHERE extract(year from launch_date)=y.yr AND (visibility = 'public' OR app_is_staff()) AND ($1 OR NOT is_demo)) launched,
      (SELECT count(*) FROM projects WHERE extract(year from actual_completion)=y.yr AND (visibility = 'public' OR app_is_staff()) AND ($1 OR NOT is_demo)) completed,
      (SELECT count(*) FROM projects WHERE extract(year from expected_completion)=y.yr AND actual_completion IS NULL AND (visibility = 'public' OR app_is_staff()) AND ($1 OR NOT is_demo)) due,
      (SELECT round(percentile_cont(0.5) WITHIN GROUP (ORDER BY rate)::numeric) FROM price_observations WHERE subject_type='project' AND price_kind='asking' AND rate_unit='per_sqft' AND area_basis='carpet' AND extract(year from observed_on)=y.yr AND ($1 OR NOT is_demo)) median_carpet,
      (SELECT round(percentile_cont(0.5) WITHIN GROUP (ORDER BY rate)::numeric) FROM price_observations WHERE subject_type='project' AND price_kind='asking' AND rate_unit='per_sqft' AND area_basis='super_builtup' AND extract(year from observed_on)=y.yr AND ($1 OR NOT is_demo)) median_sba,
      (SELECT count(*) FROM price_observations WHERE extract(year from observed_on)=y.yr AND ($1 OR NOT is_demo)) observations
    FROM y ORDER BY y.yr`, [includeDemo])).rows;
  return rows.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v == null ? null : Number(v)])));
}));
