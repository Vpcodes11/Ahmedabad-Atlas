import { route, parseBbox, fc } from '@/lib/api';
import { withDb } from '@/lib/db';

export const GET = route(async (req, { session }) => {
  const sp = req.nextUrl.searchParams;
  const bbox = parseBbox(sp.get('bbox'));
  const params: unknown[] = [];
  const w = ["(lp.visibility = 'public' OR app_is_staff())"];
  if (bbox) { params.push(...bbox); w.push('lp.centroid && ST_MakeEnvelope($1,$2,$3,$4,4326)'); }
  if (sp.get('includeDemo') === '0') w.push('NOT lp.is_demo');
  if (sp.get('landUse')) { params.push(sp.get('landUse')!.split(',')); w.push(`lp.land_use = ANY($${params.length})`); }
  if (sp.get('locality')) { params.push(sp.get('locality')); w.push(`l.slug = $${params.length}`); }
  if (sp.get('minSqm')) { params.push(Number(sp.get('minSqm'))); w.push(`lp.area_sqm >= $${params.length}`); }
  if (sp.get('maxSqm')) { params.push(Number(sp.get('maxSqm'))); w.push(`lp.area_sqm <= $${params.length}`); }
  if (sp.get('status')) { params.push(sp.get('status')!.split(',')); w.push(`ll.status = ANY($${params.length})`); }
  return withDb(session, async (c) => {
    const rows = (await c.query(`SELECT lp.id, lp.survey_no, lp.block_no, lp.tp_scheme, lp.final_plot_no, lp.village, lp.area_sqm, lp.land_use, lp.boundary_kind,
        lp.is_demo, lp.verification, lp.road_width_m, lp.corner_plot, l.name locality, l.slug locality_slug,
        ll.status listing_status, ll.asking_price, ll.rate, ll.rate_unit,
        ST_AsGeoJSON(coalesce(lp.geom, lp.centroid), 7)::json geometry, ST_X(lp.centroid) lon, ST_Y(lp.centroid) lat
      FROM land_parcels lp LEFT JOIN localities l ON l.id=lp.locality_id
      LEFT JOIN LATERAL (SELECT * FROM land_listings WHERE parcel_id=lp.id ORDER BY created_at DESC LIMIT 1) ll ON true
      WHERE ${w.join(' AND ')} LIMIT 5000`, params)).rows;
    return fc(rows.map(({ geometry, ...p }) => ({ type: 'Feature', id: p.id, geometry, properties: { ...p, area_sqm: Number(p.area_sqm), rate: p.rate == null ? null : Number(p.rate), asking_price: p.asking_price == null ? null : Number(p.asking_price) } })));
  });
});
