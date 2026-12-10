import { route } from '@/lib/api';
import { withDb } from '@/lib/db';

// Global search across projects, developers, localities, wards, land identifiers, POIs/landmarks, RERA numbers & coordinates.
export const GET = route(async (req, { session }) => {
  const q = (req.nextUrl.searchParams.get('q') ?? '').trim().slice(0, 120);
  if (q.length < 2) return { query: q, groups: [] };
  const coord = q.match(/^\s*(-?\d{1,2}\.\d+)\s*[, ]\s*(-?\d{2,3}\.\d+)\s*$/);
  const like = `%${q}%`;
  return withDb(session, async (c) => {
    const groups: { type: string; label: string; items: any[] }[] = [];
    if (coord) {
      const lat = Number(coord[1]), lon = Number(coord[2]);
      groups.push({ type: 'coordinate', label: 'Coordinates', items: [{ id: `${lat},${lon}`, title: `${lat.toFixed(5)}, ${lon.toFixed(5)}`, subtitle: 'Fly to location', lon, lat }] });
    }
    const tps = (await c.query(`SELECT t.id, 'TP ' || t.tps_no || ' · ' || coalesce(t.area_village,'') title, t.authority || ' · ' || t.stage || CASE WHEN t.final_sanctioned_on IS NOT NULL THEN ' (final ' || t.final_sanctioned_on || ')' WHEN t.draft_sanctioned_on IS NOT NULL THEN ' (draft ' || t.draft_sanctioned_on || ')' ELSE '' END subtitle, t.document_url, ST_X(l.centroid) lon, ST_Y(l.centroid) lat FROM tp_schemes t LEFT JOIN localities l ON l.id=t.locality_id WHERE t.tps_no = regexp_replace($1,'[^0-9]','','g') OR t.area_village ILIKE $2 LIMIT 6`, [q, like])).rows;
    const [projects, developers, localities, land, pois, wards] = await Promise.all([
      c.query(`SELECT p.id, p.name title, coalesce(l.name,'') || CASE WHEN p.rera_number IS NOT NULL THEN ' · ' || p.rera_number ELSE '' END subtitle, ST_X(p.geom) lon, ST_Y(p.geom) lat, p.is_demo, similarity(p.name,$2) s
        FROM projects p LEFT JOIN localities l ON l.id=p.locality_id WHERE (p.visibility = 'public' OR app_is_staff()) AND (p.name ILIKE $1 OR p.rera_number ILIKE $1 OR p.address ILIKE $1 OR p.name % $2) ORDER BY s DESC LIMIT 8`, [like, q]),
      c.query(`SELECT slug id, name title, CASE WHEN is_demo THEN 'Demo developer' ELSE 'Developer' END subtitle, is_demo FROM developers WHERE (visibility='public' OR app_is_staff()) AND (name ILIKE $1 OR name % $2) ORDER BY similarity(name,$2) DESC LIMIT 5`, [like, q]),
      c.query(`SELECT slug id, name title, kind subtitle, ST_X(centroid) lon, ST_Y(centroid) lat FROM localities WHERE name ILIKE $1 OR name % $2 ORDER BY similarity(name,$2) DESC LIMIT 6`, [like, q]),
      c.query(`SELECT id, concat_ws(' · ', 'Survey ' || survey_no, 'Block ' || block_no, 'TP ' || tp_scheme, 'FP ' || final_plot_no) title, coalesce(village,'') subtitle, ST_X(centroid) lon, ST_Y(centroid) lat, is_demo
        FROM land_parcels WHERE (visibility = 'public' OR app_is_staff()) AND (survey_no ILIKE $1 OR block_no ILIKE $1 OR tp_scheme ILIKE $1 OR final_plot_no ILIKE $1 OR original_plot_no ILIKE $1 OR village ILIKE $1) LIMIT 6`, [like]),
      c.query(`SELECT id, name title, replace(category,'_',' ') subtitle, ST_X(geom) lon, ST_Y(geom) lat FROM pois WHERE name ILIKE $1 OR name % $2 ORDER BY similarity(name,$2) DESC LIMIT 8`, [like, q]),
      c.query(`SELECT id, 'Ward ' || coalesce(code,'') || ' ' || name title, 'AMC ward (DataMeet)' subtitle, ST_X(ST_PointOnSurface(geom)) lon, ST_Y(ST_PointOnSurface(geom)) lat FROM admin_boundaries WHERE kind='ward' AND (name ILIKE $1 OR code = $2) LIMIT 4`, [like, q]),
    ]);
    if (projects.rows.length) groups.push({ type: 'project', label: 'Projects', items: projects.rows });
    if (localities.rows.length) groups.push({ type: 'locality', label: 'Localities', items: localities.rows });
    if (developers.rows.length) groups.push({ type: 'developer', label: 'Developers', items: developers.rows });
    if (land.rows.length) groups.push({ type: 'land', label: 'Land parcels', items: land.rows });
    if (wards.rows.length) groups.push({ type: 'ward', label: 'Wards', items: wards.rows });
    if (tps.length) groups.push({ type: 'tp', label: 'Town planning schemes (AUDA)', items: tps });
    if (pois.rows.length) groups.push({ type: 'poi', label: 'Landmarks & places (OSM)', items: pois.rows });
    return { query: q, groups };
  });
});
