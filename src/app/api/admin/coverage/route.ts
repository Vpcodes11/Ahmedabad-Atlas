import { route } from '@/lib/api';
import { withDb } from '@/lib/db';
// Data coverage dashboard: totals, completeness, freshness, sources, failures.
export const GET = route(async (_req, { session }) => withDb(session, async (c) => {
  const one = async (sql: string) => (await c.query(sql)).rows[0];
  const totals = await one(`SELECT
    count(*) FILTER (WHERE NOT is_demo) genuine_projects, count(*) FILTER (WHERE NOT is_demo AND visibility='public') published_projects,
    count(*) FILTER (WHERE NOT is_demo AND geocode_accuracy IN ('exact_building','project_site')) site_geocoded,
    count(*) FILTER (WHERE NOT is_demo AND geocode_accuracy='approximate_address') address_geocoded,
    count(*) FILTER (WHERE NOT is_demo AND geocode_accuracy='locality') locality_only,
    count(*) FILTER (WHERE NOT is_demo AND geocode_accuracy='unverified') ungeocoded,
    count(*) FILTER (WHERE NOT is_demo AND rera_number IS NOT NULL) with_rera,
    count(*) FILTER (WHERE NOT is_demo AND verification='officially_verified') officially_verified,
    count(*) FILTER (WHERE NOT is_demo AND jsonb_array_length(conflicts) > 0) with_conflicts,
    count(*) FILTER (WHERE is_demo AND visibility <> 'archived') demo_visible
    FROM projects`);
  const more = await one(`SELECT
    (SELECT count(DISTINCT subject_id) FROM price_observations WHERE NOT is_demo AND subject_type='project') projects_with_price,
    (SELECT count(DISTINCT project_id) FROM inventory_observations WHERE NOT is_demo) projects_with_inventory,
    (SELECT count(*) FROM developers WHERE NOT is_demo) developers,
    (SELECT count(*) FROM land_parcels WHERE NOT is_demo) land_records,
    (SELECT count(*) FROM market_observations) market_observations,
    (SELECT to_char(min(period_start),'YYYY-MM') FROM market_observations) market_from, (SELECT to_char(max(period_start),'YYYY-MM') FROM market_observations) market_to,
    (SELECT count(*) FROM tp_schemes) tp_schemes, (SELECT count(*) FROM admin_boundaries) boundary_polygons,
    (SELECT count(*) FROM localities) localities,
    (SELECT count(*) FROM submissions WHERE status='pending') pending_review,
    (SELECT max(finished_at) FROM ingest_runs WHERE status='succeeded') last_successful_run,
    (SELECT count(*) FROM source_checks WHERE changed_at > now() - interval '30 days') sources_changed_30d,
    (SELECT count(*) FROM source_checks WHERE error IS NOT NULL) source_check_errors`);
  const fields = await one(`SELECT count(*) n,
    count(developer_id) developer, count(rera_number) rera_number, count(address) address, count(launch_date) launch_date, count(expected_completion) expected_completion,
    count(possession_date) possession_date, count(total_units) total_units, count(towers_count) towers, count(floors_max) floors,
    count(*) FILTER (WHERE cardinality(configurations) > 0) configurations, count(*) FILTER (WHERE cardinality(amenities) > 0) amenities,
    count(website) website, count(phone) phone, count(land_area_sqm) land_area FROM projects WHERE NOT is_demo`);
  const localities = (await c.query(`SELECT l.name, count(p.id) projects, count(p.id) FILTER (WHERE p.geocode_accuracy IN ('exact_building','project_site')) site_located,
    count(p.id) FILTER (WHERE p.rera_number IS NOT NULL) with_rera FROM localities l LEFT JOIN projects p ON p.locality_id=l.id AND NOT p.is_demo GROUP BY l.name HAVING count(p.id) > 0 ORDER BY projects DESC`)).rows;
  const sources = (await c.query(`SELECT s.name, s.code, count(p.id) projects FROM data_sources s JOIN projects p ON p.source_id=s.id AND NOT p.is_demo GROUP BY s.name, s.code ORDER BY projects DESC`)).rows;
  const freshness = (await c.query(`SELECT date_trunc('month', retrieved_on)::date AS month, count(*) n FROM projects WHERE NOT is_demo GROUP BY 1 ORDER BY 1`)).rows;
  const integrations = (await c.query(`SELECT * FROM source_integrations ORDER BY status, name`)).rows;
  const runs = (await c.query(`SELECT id, job, status, started_at, finished_at, stats, error FROM ingest_runs ORDER BY id DESC LIMIT 10`)).rows;
  const unavailable = (await c.query(`SELECT name, organization, status, terms_notes FROM data_sources WHERE status IN ('unavailable','manual') ORDER BY name`)).rows;
  const dupes = await one(`SELECT count(*) n FROM (SELECT lower(name), locality_id FROM projects WHERE NOT is_demo GROUP BY 1,2 HAVING count(*) > 1) d`);
  return { totals: { ...totals, ...more, possible_duplicate_groups: dupes.n }, fields, localities, sources, freshness, integrations, runs, unavailable };
}), { minRole: 'analyst' });
