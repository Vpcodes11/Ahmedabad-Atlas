import { z } from 'zod';
import { route, HttpError } from '@/lib/api';
import { withDb, audit } from '@/lib/db';
import { snapshot } from '@/lib/repo';

const TABLES = { projects: 'projects', land_parcels: 'land_parcels', developers: 'developers' } as const;
const SKIP = new Set(['id', 'version', 'created_at', 'updated_at', 'geom_json', 'footprint_json', 'centroid_json', 'city_id', 'slug']);

export const GET = route(async (req, { session }) => withDb(session, async (c) => {
  const sp = req.nextUrl.searchParams;
  return (await c.query(`SELECT v.*, u.email FROM record_versions v LEFT JOIN users u ON u.id=v.changed_by WHERE subject_type=$1 AND subject_id=$2 ORDER BY v.id DESC`, [sp.get('type'), sp.get('id')])).rows;
}), { minRole: 'analyst' });

// POST { versionId } — restores a snapshot (the current state is snapshotted first, so restores are reversible)
export const POST = route(async (req, { session, ip }) => {
  const { versionId } = z.object({ versionId: z.number().int() }).parse(await req.json());
  return withDb(session, async (c) => {
    const v = (await c.query('SELECT * FROM record_versions WHERE id=$1', [versionId])).rows[0];
    if (!v) throw new HttpError(404, 'Version not found');
    const table = TABLES[v.subject_type as keyof typeof TABLES];
    if (!table) throw new HttpError(400, 'Unsupported type');
    const idVal = table === 'developers' ? Number(v.subject_id) : v.subject_id;
    await snapshot(c, table, idVal, session!.uid, `before restore of v${v.version}`);
    const cols = (await c.query(`SELECT column_name, udt_name FROM information_schema.columns WHERE table_name=$1`, [table])).rows;
    const data = v.data; const sets: string[] = []; const vals: unknown[] = [];
    for (const { column_name: col, udt_name } of cols) {
      if (SKIP.has(col) || ['geom', 'footprint', 'centroid'].includes(col) || !(col in data)) continue;
      vals.push(udt_name.startsWith('_') ? data[col] : data[col] && typeof data[col] === 'object' ? JSON.stringify(data[col]) : data[col]);
      sets.push(`${col} = $${vals.length}`);
    }
    if (data.geom_json) { vals.push(JSON.stringify(data.geom_json)); sets.push(`geom = ST_SetSRID(ST_GeomFromGeoJSON($${vals.length}),4326)`); }
    if (table === 'projects') { vals.push(data.footprint_json ? JSON.stringify(data.footprint_json) : null); sets.push(`footprint = CASE WHEN $${vals.length}::text IS NULL THEN NULL ELSE ST_SetSRID(ST_GeomFromGeoJSON($${vals.length}),4326) END`); }
    if (data.centroid_json) { vals.push(JSON.stringify(data.centroid_json)); sets.push(`centroid = ST_SetSRID(ST_GeomFromGeoJSON($${vals.length}),4326)`); }
    vals.push(idVal);
    await c.query(`UPDATE ${table} SET ${sets.join(', ')}, version = version + 1, updated_at = now() WHERE id = $${vals.length}`, vals);
    await audit(c, session, `${table}.restore`, table, String(v.subject_id), { restoredVersion: v.version }, ip);
    return { restored: true, from: v.version };
  });
}, { minRole: 'data_editor' });
