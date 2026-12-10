import { route } from '@/lib/api';
import { withDb } from '@/lib/db';
export const GET = route(async (_req, { session }) => withDb(session, async (c) => (await c.query(`SELECT
  (SELECT count(*) FROM projects) projects, (SELECT count(*) FROM projects WHERE is_demo) demo_projects,
  (SELECT count(*) FROM projects WHERE verification='officially_verified') verified_projects,
  (SELECT count(*) FROM land_parcels) parcels, (SELECT count(*) FROM developers) developers,
  (SELECT count(*) FROM submissions WHERE status='pending') pending_submissions, (SELECT count(*) FROM import_batches WHERE status='preview') open_imports,
  (SELECT count(*) FROM price_observations) price_obs, (SELECT count(*) FROM inventory_observations) inventory_obs,
  (SELECT max(at) FROM audit_logs) last_activity`)).rows[0]), { minRole: 'analyst' });
