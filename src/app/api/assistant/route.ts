import { z } from 'zod';
import { route } from '@/lib/api';
import { withDb } from '@/lib/db';
import { parseQuery } from '@/lib/shared/nlquery';
import { filtersToParams } from '@/lib/shared/filters';
import { PROJECT_LIST_SQL, projectWhere, projectFeature } from '@/lib/repo';

// Map-connected query assistant. Always resolves to validated structured filters and answers ONLY from DB rows.
// (An LLM can be plugged in to improve parsing — see docs/ASSISTANT.md — but it may only emit the same filter schema.)
export const POST = route(async (req, { session }) => {
  const { q, includeDemo } = z.object({ q: z.string().min(2).max(300), includeDemo: z.boolean().optional() }).parse(await req.json());
  return withDb(session, async (c) => {
    const locs = (await c.query('SELECT slug, name FROM localities')).rows;
    const parsed = parseQuery(q, locs);
    parsed.filters.includeDemo = includeDemo ?? true;
    const response: any = { parsed, mode: 'structured-parser', answer: [] as string[], sources: [] as string[] };
    if (parsed.intent === 'compare_localities') {
      response.compare = parsed.localities.slice(0, 4);
      response.answer.push(`Opening a side-by-side comparison of ${parsed.localities.length} localities. Values come only from mapped records; empty cells mean no data.`);
      return response;
    }
    if (parsed.intent === 'land') {
      const params: unknown[] = [includeDemo !== false];
      let w = `(lp.visibility = 'public' OR app_is_staff()) AND ($1 OR NOT lp.is_demo)`;
      if (parsed.localities.length) { params.push(parsed.localities); w += ` AND (l.slug = ANY($2) OR EXISTS (SELECT 1 FROM localities x WHERE x.slug = ANY($2) AND ST_DWithin(x.centroid::geography, lp.centroid::geography, 4000)))`; }
      if (/ring road/.test(q.toLowerCase())) w += ` AND EXISTS (SELECT 1 FROM infrastructure i WHERE i.kind='highway' AND ST_DWithin(i.geom::geography, lp.centroid::geography, 2000))`;
      const rows = (await c.query(`SELECT lp.id, lp.survey_no, lp.is_demo, l.name locality, ll.rate, ll.rate_unit, ll.status, lp.area_sqm, ST_X(lp.centroid) lon, ST_Y(lp.centroid) lat
        FROM land_parcels lp LEFT JOIN localities l ON l.id=lp.locality_id LEFT JOIN LATERAL (SELECT * FROM land_listings WHERE parcel_id=lp.id ORDER BY created_at DESC LIMIT 1) ll ON true
        WHERE ${w} AND coalesce(ll.status,'available')='available' LIMIT 50`, params)).rows;
      response.land = rows;
      response.answer.push(rows.length ? `${rows.length} available land listing(s) match${rows.every((r) => r.is_demo) ? ' — all are DEMO records, not real listings' : ''}.` : 'No land listings in the database match this request.');
      if (/ring road/.test(q.toLowerCase())) response.answer.push('“Near SP Ring Road” is interpreted as ≤2 km straight-line from an OSM motorway/trunk segment.');
      response.sources = ['Platform database (land_listings)', 'OpenStreetMap (road geometry)'];
      return response;
    }
    const params: unknown[] = [];
    const where = projectWhere(parsed.filters, null, params);
    const rows = (await c.query(`${PROJECT_LIST_SQL} WHERE ${where} ORDER BY p.name LIMIT 200`, params)).rows;
    response.results = rows.map(projectFeature);
    response.query = filtersToParams(parsed.filters).toString();
    const demo = rows.filter((r) => r.is_demo).length;
    response.answer.push(rows.length ? `${rows.length} project(s) match: ${parsed.explanation.join('; ') || 'no specific constraints recognised'}.` : `No mapped projects match (${parsed.explanation.join('; ') || 'nothing recognised'}).`);
    if (demo) response.answer.push(`${demo} of these are DEMO records with synthetic values — not real projects.`);
    if (parsed.filters.budgetMax) response.answer.push('Budget is compared against the lowest advertised unit price in each project’s latest asking-price observation.');
    if (parsed.filters.metroKm) response.answer.push('Metro proximity uses straight-line distance to OSM-mapped stations whose operational status is not independently verified.');
    if (parsed.unparsed.length) response.answer.push(`Not understood: “${parsed.unparsed.slice(0, 6).join(' ')}”.`);
    response.sources = [...new Set(rows.map((r) => (r.is_demo ? 'Synthetic demo data' : `Project record (${r.verification})`)))];
    return response;
  });
}, { bucket: 'write', capacity: 30 });
