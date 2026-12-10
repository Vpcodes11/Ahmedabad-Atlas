import 'server-only';
import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import { kml as kmlToGeo } from '@tmcw/togeojson';
import { DOMParser } from '@xmldom/xmldom';
import type { PoolClient } from 'pg';
import { ProjectInput, LandInput, DeveloperInput, PriceObsInput, InventoryObsInput, VER_RANK } from './schemas';
import type { Session } from './auth';
import { writeProject, writeLand, writeDeveloper } from './admin';
import { audit } from './db';

export type ImportTarget = 'projects' | 'land' | 'developers' | 'price_observations' | 'inventory_observations' | 'boundaries';
export const TARGETS: ImportTarget[] = ['projects', 'land', 'developers', 'price_observations', 'inventory_observations', 'boundaries'];

export function parseFile(name: string, buf: Buffer): Record<string, unknown>[] {
  const ext = name.toLowerCase().split('.').pop();
  if (ext === 'csv' || ext === 'tsv' || ext === 'txt') {
    const r = Papa.parse<Record<string, unknown>>(buf.toString('utf8').replace(/^﻿/, ''), { header: true, skipEmptyLines: 'greedy', transformHeader: (h) => h.trim() });
    return r.data;
  }
  if (ext === 'xlsx' || ext === 'xls') {
    const wb = XLSX.read(buf, { type: 'buffer' });
    return XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' });
  }
  let geo: any;
  if (ext === 'geojson' || ext === 'json') geo = JSON.parse(buf.toString('utf8'));
  else if (ext === 'kml') geo = kmlToGeo(new DOMParser().parseFromString(buf.toString('utf8'), 'text/xml') as any);
  else throw new Error(`Unsupported file type .${ext} (use CSV, XLSX, GeoJSON or KML)`);
  const feats = geo.type === 'FeatureCollection' ? geo.features : geo.type === 'Feature' ? [geo] : [];
  return feats.map((f: any) => {
    const props = { ...(f.properties ?? {}) };
    const g = f.geometry;
    if (g?.type === 'Point') { props.lon ??= g.coordinates[0]; props.lat ??= g.coordinates[1]; }
    else if (g) { props.geometry = g; props.footprint_geojson = g; }
    return props;
  });
}

export interface RowReport { row: number; ok: boolean; action: 'insert' | 'update' | 'conflict' | 'skip' | 'error'; matchId?: string | null; errors?: string[]; summary?: string; data?: unknown }

const validators: Record<ImportTarget, any> = { projects: ProjectInput, land: LandInput, developers: DeveloperInput, price_observations: PriceObsInput, inventory_observations: InventoryObsInput, boundaries: null };

export async function previewImport(c: PoolClient, target: ImportTarget, rows: Record<string, unknown>[]): Promise<RowReport[]> {
  const out: RowReport[] = [];
  for (let i = 0; i < rows.length; i++) {
    const raw = rows[i];
    if (target === 'boundaries') {
      const ok = !!raw.geometry && /Polygon/.test((raw.geometry as any).type) && !!(raw.name || raw.Name);
      out.push({ row: i + 1, ok, action: ok ? 'insert' : 'error', errors: ok ? undefined : ['Polygon geometry and name required'], summary: String(raw.name ?? raw.Name ?? ''), data: raw });
      continue;
    }
    const parsed = validators[target].safeParse(raw);
    if (!parsed.success) {
      out.push({ row: i + 1, ok: false, action: 'error', errors: parsed.error.issues.map((e: any) => `${e.path.join('.') || 'row'}: ${e.message}`) });
      continue;
    }
    const v = parsed.data;
    let match: { id: string; verification: string } | undefined;
    if (target === 'projects') {
      match = v.rera_number ? (await c.query('SELECT id, verification FROM projects WHERE rera_number=$1', [v.rera_number])).rows[0] : undefined;
      match ??= (await c.query(`SELECT id, verification FROM projects WHERE lower(name)=lower($1) AND ST_DWithin(geom::geography, ST_SetSRID(ST_MakePoint($2,$3),4326)::geography, 400)`, [v.name, v.lon, v.lat])).rows[0];
    } else if (target === 'land') {
      if (v.survey_no) match = (await c.query('SELECT id, verification FROM land_parcels WHERE survey_no=$1 AND coalesce(village,\'\')=coalesce($2,\'\')', [v.survey_no, v.village])).rows[0];
      if (!match && v.final_plot_no && v.tp_scheme) match = (await c.query('SELECT id, verification FROM land_parcels WHERE final_plot_no=$1 AND tp_scheme=$2', [v.final_plot_no, v.tp_scheme])).rows[0];
    } else if (target === 'developers') {
      match = (await c.query(`SELECT id::text, verification FROM developers WHERE lower(name)=lower($1) OR slug=$2`, [v.name, v.slug ?? ''])).rows[0];
    } else {
      const key = v.project_rera_or_slug ?? v.project_id ?? v.subject_id;
      const p = key ? (await c.query('SELECT id FROM projects WHERE rera_number=$1 OR slug=$1 OR id::text=$1', [key])).rows[0] : null;
      if (!p && v.subject_type !== 'locality') { out.push({ row: i + 1, ok: false, action: 'error', errors: [`No project matches "${key ?? ''}" (use RERA number, slug or id)`] }); continue; }
      out.push({ row: i + 1, ok: true, action: 'insert', matchId: p?.id ?? null, summary: `${v.price_kind ?? v.inventory_kind} · ${v.observed_on ?? 'today'}`, data: v });
      continue;
    }
    const lower = match && (VER_RANK[v.verification] ?? 0) < (VER_RANK[match.verification] ?? 0);
    out.push({ row: i + 1, ok: true, action: match ? (lower ? 'conflict' : 'update') : 'insert', matchId: match?.id ?? null,
      summary: v.name ?? [v.survey_no && `Survey ${v.survey_no}`, v.village, v.final_plot_no && `FP ${v.final_plot_no}`].filter(Boolean).join(' · '),
      errors: lower ? [`Existing record is "${match!.verification}"; incoming "${v.verification}" will be queued for review, not applied`] : undefined, data: raw });
  }
  return out;
}

export async function commitImport(c: PoolClient, s: Session, batchId: number, ip?: string) {
  const b = (await c.query("SELECT * FROM import_batches WHERE id=$1 AND status='preview'", [batchId])).rows[0];
  if (!b) throw new Error('Batch not found or already processed');
  const report: RowReport[] = b.report.rows;
  const results = { inserted: 0, updated: 0, queued: 0, skipped: 0, errors: 0 };
  for (const r of report) {
    if (!r.ok || r.action === 'error' || r.action === 'skip') { results.skipped++; continue; }
    const raw = b.rows[r.row - 1];
    await c.query('SAVEPOINT row_sp');
    try {
      if (b.target === 'projects') {
        const res = await writeProject(c, s, raw, r.action === 'insert' ? null : r.matchId!, `import batch #${batchId} row ${r.row}`, ip);
        res.action === 'created' ? results.inserted++ : res.action === 'updated' ? results.updated++ : results.queued++;
      } else if (b.target === 'land') {
        const res = await writeLand(c, s, raw, r.action === 'insert' ? null : r.matchId!, `import batch #${batchId}`, ip);
        res.action === 'created' ? results.inserted++ : res.action === 'updated' ? results.updated++ : results.queued++;
      } else if (b.target === 'developers') {
        if (r.action === 'insert') { await writeDeveloper(c, s, raw, null, ip); results.inserted++; }
        else if (r.action === 'update') { await writeDeveloper(c, s, raw, Number(r.matchId), ip); results.updated++; }
        else { await c.query(`INSERT INTO submissions(submitted_by,subject_type,subject_id,kind,payload,note) VALUES ($1,'developer',$2,'conflict',$3,'import: lower verification')`, [s.uid, r.matchId, JSON.stringify(raw)]); results.queued++; }
      } else if (b.target === 'price_observations') {
        const v = PriceObsInput.parse(raw);
        const src = v.source_code ? (await c.query('SELECT id FROM data_sources WHERE code=$1', [v.source_code])).rows[0]?.id : null;
        await c.query(`INSERT INTO price_observations(subject_type,subject_id,geom,observed_on,price_kind,configuration,amount,amount_min,amount_max,rate,rate_unit,area_basis,sample_size,source_id,source_url,retrieved_on,verification,confidence,is_demo)
          VALUES ($1,$2,(SELECT geom FROM projects WHERE id::text=$2),coalesce($3::date,current_date),$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)`,
          [v.subject_type, r.matchId ?? v.subject_id, v.observed_on, v.price_kind, v.configuration, v.amount, v.amount_min, v.amount_max, v.rate, v.rate_unit ?? null, v.area_basis, v.sample_size, src, v.source_url, v.retrieved_on, v.verification, v.confidence, v.is_demo ?? false]);
        results.inserted++;
      } else if (b.target === 'inventory_observations') {
        const v = InventoryObsInput.parse(raw);
        const src = v.source_code ? (await c.query('SELECT id FROM data_sources WHERE code=$1', [v.source_code])).rows[0]?.id : null;
        await c.query(`INSERT INTO inventory_observations(project_id,observed_on,inventory_kind,configuration,total_units,booked_units,sold_units,available_units,reserved_units,source_id,source_url,retrieved_on,verification,confidence,is_demo)
          VALUES ($1,coalesce($2::date,current_date),$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
          [r.matchId, v.observed_on, v.inventory_kind, v.configuration, v.total_units, v.booked_units, v.sold_units, v.available_units, v.reserved_units, src, v.source_url, v.retrieved_on, v.verification, v.confidence, v.is_demo ?? false]);
        results.inserted++;
      } else if (b.target === 'boundaries') {
        const kind = ['ward', 'zone', 'municipal_limit', 'planning_authority', 'tp_scheme', 'dp_zone', 'village', 'other'].includes(String(raw.kind)) ? raw.kind : 'other';
        await c.query(`INSERT INTO admin_boundaries(city_id,kind,code,name,jurisdiction,geom,properties,source_url,source_published_on,retrieved_on,verification,confidence,notes)
          VALUES ((SELECT id FROM cities WHERE slug='ahmedabad'),$1,$2,$3,$4,ST_Multi(ST_CollectionExtract(ST_MakeValid(ST_Force2D(ST_SetSRID(ST_GeomFromGeoJSON($5),4326))),3)),$6,$7,$8,current_date,$9,$10,$11)`,
          [kind, raw.code ?? null, raw.name ?? raw.Name, raw.jurisdiction ?? null, JSON.stringify(raw.geometry), JSON.stringify(raw), raw.source_url ?? null,
           raw.source_published_on || null, raw.verification ?? 'user_submitted', raw.confidence ?? 'low', raw.notes ?? `Imported in batch #${batchId}`]);
        results.inserted++;
      }
      await c.query('RELEASE SAVEPOINT row_sp');
    } catch (e: any) {
      await c.query('ROLLBACK TO SAVEPOINT row_sp');
      r.errors = [...(r.errors ?? []), `commit failed: ${e.message?.slice(0, 300)}`]; r.ok = false; results.errors++;
    }
  }
  await c.query("UPDATE import_batches SET status='committed', committed_at=now(), report=$2 WHERE id=$1", [batchId, JSON.stringify({ ...b.report, rows: report, results })]);
  await audit(c, s, 'import.commit', 'import_batch', String(batchId), results, ip);
  return results;
}
