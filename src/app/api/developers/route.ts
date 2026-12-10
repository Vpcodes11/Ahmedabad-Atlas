import { route } from '@/lib/api';
import { withDb } from '@/lib/db';
export const GET = route(async (req, { session }) => withDb(session, async (c) => {
  const q = req.nextUrl.searchParams.get('q');
  return (await c.query(`SELECT d.id, d.slug, d.name, d.website, d.phone, d.email, d.is_demo, d.verification,
      count(p.id) total, count(p.id) FILTER (WHERE p.status='completed') completed, count(p.id) FILTER (WHERE p.status IN ('under_construction','delayed','stalled')) active,
      count(p.id) FILTER (WHERE p.status='upcoming') upcoming, array_remove(array_agg(DISTINCT p.category),NULL) categories,
      array_remove(array_agg(DISTINCT l.name),NULL) localities
    FROM developers d LEFT JOIN projects p ON p.developer_id=d.id AND (p.visibility = 'public' OR app_is_staff()) LEFT JOIN localities l ON l.id=p.locality_id
    WHERE ($1::text IS NULL OR d.name ILIKE '%'||$1||'%') GROUP BY d.id ORDER BY d.is_demo, d.name`, [q])).rows;
}));
