import 'server-only';
import type { PoolClient } from 'pg';
import type { Session } from './auth';
import { audit } from './db';
import { snapshot } from './repo';
import { ProjectInput, LandInput, DeveloperInput, slugify, VER_RANK } from './schemas';
import type { z } from 'zod';
import { HttpError } from './api';

async function sourceId(c: PoolClient, code?: string | null) {
  if (!code) return null;
  const r = await c.query('SELECT id FROM data_sources WHERE code=$1', [code]);
  if (!r.rowCount) throw new HttpError(400, `Unknown source_code "${code}" (see /api/sources)`);
  return r.rows[0].id as number;
}
async function localityId(c: PoolClient, slug: string | null | undefined, lon?: number, lat?: number) {
  if (slug) {
    const r = await c.query('SELECT id FROM localities WHERE slug=$1', [slug]);
    if (!r.rowCount) throw new HttpError(400, `Unknown locality_slug "${slug}"`);
    return r.rows[0].id as number;
  }
  if (lon == null || lat == null) return null;
  const r = await c.query(`SELECT id FROM localities WHERE kind <> 'corridor' AND ST_DWithin(centroid::geography, ST_SetSRID(ST_MakePoint($1,$2),4326)::geography, 4000)
    ORDER BY centroid::geography <-> ST_SetSRID(ST_MakePoint($1,$2),4326)::geography LIMIT 1`, [lon, lat]);
  return r.rows[0]?.id ?? null;
}
async function developerId(c: PoolClient, slug?: string | null) {
  if (!slug) return null;
  const r = await c.query('SELECT id FROM developers WHERE slug=$1', [slug]);
  if (!r.rowCount) throw new HttpError(400, `Unknown developer_slug "${slug}" — create the developer first`);
  return r.rows[0].id as number;
}

export interface WriteResult { id: string; action: 'created' | 'updated' | 'queued_conflict'; version?: number; submissionId?: number }

/**
 * Creates or updates a project. Never silently overwrites a record whose verification is HIGHER than the
 * incoming data: such updates are queued as a 'conflict' submission for human review.
 */
export async function writeProject(c: PoolClient, s: Session, raw: unknown, id: string | null, note = 'admin edit', ip?: string): Promise<WriteResult> {
  const v = ProjectInput.parse(raw);
  if (id) {
    const cur = (await c.query('SELECT verification FROM projects WHERE id=$1', [id])).rows[0];
    if (!cur) throw new HttpError(404, 'Project not found');
    if ((VER_RANK[v.verification] ?? 0) < (VER_RANK[cur.verification] ?? 0)) {
      const sub = await c.query(`INSERT INTO submissions(submitted_by,subject_type,subject_id,kind,payload,note) VALUES ($1,'project',$2,'conflict',$3,$4) RETURNING id`,
        [s.uid, id, JSON.stringify(v), `Incoming verification "${v.verification}" is lower than existing "${cur.verification}". ${note}`]);
      await audit(c, s, 'project.update_blocked_lower_confidence', 'project', id, { submission: sub.rows[0].id }, ip);
      return { id, action: 'queued_conflict', submissionId: sub.rows[0].id };
    }
  }
  const [src, loc, dev] = await Promise.all([sourceId(c, v.source_code), localityId(c, v.locality_slug, v.lon, v.lat), developerId(c, v.developer_slug)]);
  const footprint = v.footprint_geojson ? JSON.stringify(v.footprint_geojson.geometry ?? v.footprint_geojson) : null;
  const vals = [v.name, dev, v.category, v.status, v.status_verified ?? false, v.address, loc, v.lon, v.lat, footprint, v.rera_number, v.rera_status, v.website,
    v.launch_date, v.expected_completion, v.actual_completion, v.possession_date, v.land_area_sqm, v.towers_count, v.floors_max, v.total_units,
    v.residential_units, v.commercial_units, v.configurations ?? [], v.amenities ?? [], v.parking, v.architect, v.contractor, v.sales_office_address,
    v.phone, v.email, v.whatsapp, v.description, v.visibility, src, v.source_url, v.source_published_on, v.retrieved_on, v.verification, v.confidence, v.is_demo ?? false];
  const cols = `name,developer_id,category,status,status_verified,address,locality_id,geom,footprint,rera_number,rera_status,website,launch_date,expected_completion,actual_completion,possession_date,
    land_area_sqm,towers_count,floors_max,total_units,residential_units,commercial_units,configurations,amenities,parking,architect,contractor,sales_office_address,phone,email,whatsapp,description,
    visibility,source_id,source_url,source_published_on,retrieved_on,verification,confidence,is_demo`;
  const exprs = `$1,$2,$3,$4,$5,$6,$7,ST_SetSRID(ST_MakePoint($8,$9),4326),CASE WHEN $10::text IS NULL THEN NULL ELSE ST_Multi(ST_CollectionExtract(ST_MakeValid(ST_SetSRID(ST_GeomFromGeoJSON($10),4326)),3)) END,
    $11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30,$31,$32,$33,$34,$35,$36,$37,$38,$39,$40,$41`;
  if (!id) {
    let slug = slugify(v.name); const clash = await c.query('SELECT 1 FROM projects WHERE slug=$1', [slug]); if (clash.rowCount) slug += '-' + Math.random().toString(36).slice(2, 6);
    const r = await c.query(`INSERT INTO projects(city_id,slug,${cols}) VALUES ((SELECT id FROM cities WHERE slug='ahmedabad'),$42,${exprs}) RETURNING id`, [...vals, slug]);
    const newId = r.rows[0].id;
    await c.query(`INSERT INTO project_status_history(project_id,status,observed_on,note,source_id,source_url,verification,confidence) VALUES ($1,$2,current_date,'record created',$3,$4,$5,$6)`, [newId, v.status, src, v.source_url, v.verification, v.confidence]);
    await audit(c, s, 'project.create', 'project', newId, { name: v.name, note }, ip);
    return { id: newId, action: 'created', version: 1 };
  }
  const prev = await snapshot(c, 'projects', id, s.uid, note);
  const exprList = splitTopLevel(exprs);
  const colList = cols.split(',').map((x) => x.trim());
  if (exprList.length !== colList.length) throw new Error('column/expression mismatch');
  const sets = colList.map((col, i) => `${col} = ${exprList[i]}`);
  const r = await c.query(`UPDATE projects SET ${sets.join(', ')}, version = version + 1, updated_at = now(), last_verified_at = CASE WHEN $39 = 'officially_verified' THEN now() ELSE last_verified_at END WHERE id = $42 RETURNING version`, [...vals, id]);
  if (prev && prev.status !== v.status)
    await c.query(`INSERT INTO project_status_history(project_id,status,observed_on,note,source_id,source_url,verification,confidence) VALUES ($1,$2,current_date,$3,$4,$5,$6,$7)`, [id, v.status, note, src, v.source_url, v.verification, v.confidence]);
  await audit(c, s, 'project.update', 'project', id, { note, version: r.rows[0].version }, ip);
  return { id, action: 'updated', version: r.rows[0].version };
}

function splitTopLevel(s: string) {
  const out: string[] = []; let depth = 0, cur = '';
  for (const ch of s) {
    if (ch === '(') depth++; if (ch === ')') depth--;
    if (ch === ',' && depth === 0) { out.push(cur.trim()); cur = ''; } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

export async function writeLand(c: PoolClient, s: Session, raw: unknown, id: string | null, note = 'admin edit', ip?: string): Promise<WriteResult> {
  const v = LandInput.parse(raw);
  if (id) {
    const cur = (await c.query('SELECT verification FROM land_parcels WHERE id=$1', [id])).rows[0];
    if (!cur) throw new HttpError(404, 'Parcel not found');
    if ((VER_RANK[v.verification] ?? 0) < (VER_RANK[cur.verification] ?? 0)) {
      const sub = await c.query(`INSERT INTO submissions(submitted_by,subject_type,subject_id,kind,payload,note) VALUES ($1,'land_parcel',$2,'conflict',$3,$4) RETURNING id`,
        [s.uid, id, JSON.stringify(v), `Incoming verification "${v.verification}" is lower than existing "${cur.verification}".`]);
      return { id, action: 'queued_conflict', submissionId: sub.rows[0].id };
    }
  }
  const geom = v.geometry ? JSON.stringify(v.geometry.geometry ?? v.geometry) : null;
  const src = await sourceId(c, v.source_code);
  const loc = await localityId(c, v.locality_slug, v.lon, v.lat);
  const params = [loc, v.village, v.survey_no, v.block_no, v.tp_scheme, v.original_plot_no, v.final_plot_no, geom, v.lon ?? null, v.lat ?? null,
    v.boundary_kind === 'none' && geom ? 'user_uploaded' : v.boundary_kind, v.area_sqm, v.land_use, v.zoning, v.na_status, v.fsi, v.dev_regulations, v.ownership_type,
    v.road_frontage_m, v.road_width_m, v.corner_plot, v.visibility, src, v.source_url, v.retrieved_on, v.verification, v.confidence, v.is_demo ?? false];
  const geomExpr = `CASE WHEN $8::text IS NULL THEN NULL ELSE ST_Multi(ST_CollectionExtract(ST_MakeValid(ST_SetSRID(ST_GeomFromGeoJSON($8),4326)),3)) END`;
  const centroidExpr = `CASE WHEN $8::text IS NULL THEN ST_SetSRID(ST_MakePoint($9,$10),4326) ELSE ST_PointOnSurface(ST_SetSRID(ST_GeomFromGeoJSON($8),4326)) END`;
  const areaExpr = `coalesce($12, CASE WHEN $8::text IS NULL THEN NULL ELSE ST_Area(ST_SetSRID(ST_GeomFromGeoJSON($8),4326)::geography) END)`;
  let pid = id;
  if (!id) {
    const r = await c.query(`INSERT INTO land_parcels(city_id,locality_id,village,survey_no,block_no,tp_scheme,original_plot_no,final_plot_no,geom,centroid,boundary_kind,area_sqm,land_use,zoning,na_status,fsi,dev_regulations,ownership_type,road_frontage_m,road_width_m,corner_plot,visibility,source_id,source_url,retrieved_on,verification,confidence,is_demo)
      VALUES ((SELECT id FROM cities WHERE slug='ahmedabad'),$1,$2,$3,$4,$5,$6,$7,${geomExpr},${centroidExpr},$11,${areaExpr},$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28) RETURNING id`, params);
    pid = r.rows[0].id;
    await audit(c, s, 'land.create', 'land_parcel', pid, { note }, ip);
  } else {
    await snapshot(c, 'land_parcels', id, s.uid, note);
    await c.query(`UPDATE land_parcels SET locality_id=$1,village=$2,survey_no=$3,block_no=$4,tp_scheme=$5,original_plot_no=$6,final_plot_no=$7,
      geom=coalesce(${geomExpr}, geom), centroid=CASE WHEN $8::text IS NULL AND $9::float IS NULL THEN centroid ELSE ${centroidExpr} END, boundary_kind=$11, area_sqm=coalesce(${areaExpr}, area_sqm),
      land_use=$13,zoning=$14,na_status=$15,fsi=$16,dev_regulations=$17,ownership_type=$18,road_frontage_m=$19,road_width_m=$20,corner_plot=$21,visibility=$22,
      source_id=$23,source_url=$24,retrieved_on=$25,verification=$26,confidence=$27,is_demo=$28,version=version+1,updated_at=now() WHERE id=$29`, [...params, id]);
    await audit(c, s, 'land.update', 'land_parcel', id, { note }, ip);
  }
  if (v.listing_status || v.asking_price != null || v.rate != null) {
    await c.query(`INSERT INTO land_listings(parcel_id,status,asking_price,rate,rate_unit,contact_business_name,contact_phone,contact_email,listed_on,is_demo,source_id,source_url,verification,confidence)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,current_date,$9,$10,$11,$12,$13)`,
      [pid, v.listing_status ?? 'available', v.asking_price, v.rate, v.rate_unit ?? null, v.contact_business_name, v.contact_phone, v.contact_email, v.is_demo ?? false, src, v.source_url, v.verification, v.confidence]);
  }
  return { id: pid!, action: id ? 'updated' : 'created' };
}

export async function writeDeveloper(c: PoolClient, s: Session, raw: unknown, id: number | null, ip?: string): Promise<WriteResult> {
  const v = DeveloperInput.parse(raw);
  const src = await sourceId(c, v.source_code);
  const slug = v.slug || slugify(v.name);
  const p = [slug, v.name, v.website, v.phone, v.email, v.whatsapp, v.office_address, v.description, v.logo_url, v.visibility, v.is_demo ?? false, src, v.source_url, v.retrieved_on, v.verification, v.confidence];
  if (!id) {
    const r = await c.query(`INSERT INTO developers(slug,name,website,phone,email,whatsapp,office_address,description,logo_url,visibility,is_demo,source_id,source_url,retrieved_on,verification,confidence)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16) ON CONFLICT (slug) DO NOTHING RETURNING id`, p);
    if (!r.rowCount) throw new HttpError(409, `Developer slug "${slug}" already exists`);
    await audit(c, s, 'developer.create', 'developer', String(r.rows[0].id), { name: v.name }, ip);
    return { id: String(r.rows[0].id), action: 'created' };
  }
  await snapshot(c, 'developers', id, s.uid, 'admin edit');
  await c.query(`UPDATE developers SET slug=$1,name=$2,website=$3,phone=$4,email=$5,whatsapp=$6,office_address=$7,description=$8,logo_url=$9,visibility=$10,is_demo=$11,source_id=$12,source_url=$13,retrieved_on=$14,verification=$15,confidence=$16,version=version+1,updated_at=now() WHERE id=$17`, [...p, id]);
  await audit(c, s, 'developer.update', 'developer', String(id), null, ip);
  return { id: String(id), action: 'updated' };
}

export type ProjectInputRaw = z.input<typeof ProjectInput>;
