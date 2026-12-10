import { route, parseBbox, fc } from '@/lib/api';
import { withDb } from '@/lib/db';

export const GET = route(async (req, { session }) => {
  const sp = req.nextUrl.searchParams;
  const bbox = parseBbox(sp.get('bbox'));
  const cats = sp.get('categories')?.split(',');
  const params: unknown[] = [];
  const w: string[] = [];
  if (bbox) { params.push(...bbox); w.push('geom && ST_MakeEnvelope($1,$2,$3,$4,4326)'); }
  if (cats) { params.push(cats); w.push(`category = ANY($${params.length})`); }
  return withDb(session, async (c) => {
    const rows = (await c.query(`SELECT id, category, subcategory, name, ST_X(geom) lon, ST_Y(geom) lat FROM pois ${w.length ? 'WHERE ' + w.join(' AND ') : ''} LIMIT 5000`, params)).rows;
    return fc(rows.map((r) => ({ type: 'Feature', id: r.id, geometry: { type: 'Point', coordinates: [r.lon, r.lat] }, properties: { id: r.id, category: r.category, subcategory: r.subcategory, name: r.name } })));
  });
});
