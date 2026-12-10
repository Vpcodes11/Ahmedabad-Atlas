import { route } from '@/lib/api';
import { withDb } from '@/lib/db';
import { writeLand } from '@/lib/admin';
export const GET = route(async (_req, { session }) => withDb(session, async (c) => (await c.query(`SELECT lp.id, lp.survey_no, lp.village, lp.tp_scheme, lp.final_plot_no, lp.land_use, lp.is_demo, lp.verification, lp.visibility, round(lp.area_sqm) area_sqm, l.name locality, lp.updated_at
  FROM land_parcels lp LEFT JOIN localities l ON l.id=lp.locality_id ORDER BY lp.updated_at DESC LIMIT 500`)).rows), { minRole: 'analyst' });
export const POST = route(async (req, { session, ip }) => { const b = await req.json(); return withDb(session, (c) => writeLand(c, session!, b, null, 'created in admin', ip)); }, { minRole: 'data_editor' });
