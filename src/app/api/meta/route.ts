import { route } from '@/lib/api';
import { withDb } from '@/lib/db';
// Small bootstrap payload for the client: counts and filter vocabularies
export const GET = route(async (_req, { session }) => withDb(session, async (c) => {
  const counts = (await c.query(`SELECT
    (SELECT count(*) FROM projects WHERE (visibility = 'public' OR app_is_staff())) projects,
    (SELECT count(*) FROM projects WHERE (visibility = 'public' OR app_is_staff()) AND NOT is_demo) real_projects,
    (SELECT count(*) FROM land_parcels WHERE (visibility = 'public' OR app_is_staff())) parcels,
    (SELECT count(*) FROM land_parcels WHERE (visibility = 'public' OR app_is_staff()) AND NOT is_demo) real_parcels,
    (SELECT count(*) FROM localities) localities, (SELECT count(*) FROM pois) pois,
    (SELECT count(*) FROM admin_boundaries WHERE kind='ward') wards, (SELECT count(*) FROM developers) developers`)).rows[0];
  const developers = (await c.query(`SELECT slug, name, is_demo FROM developers WHERE visibility='public' ORDER BY is_demo, name`)).rows;
  const localities = (await c.query(`SELECT slug, name FROM localities ORDER BY name`)).rows;
  const configs = (await c.query(`SELECT DISTINCT unnest(configurations) cfg FROM projects ORDER BY 1`)).rows.map((r) => r.cfg);
  return { counts: Object.fromEntries(Object.entries(counts).map(([k, v]) => [k, Number(v)])), developers, localities, configs };
}));
