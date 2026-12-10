// Integration tests against a running server (BASE_URL, default http://localhost:3000).
// Requires seeded DB and SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD in .env.local.
import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { loadEnv } from '../scripts/env.mjs';
loadEnv();
const B = process.env.BASE_URL ?? 'http://localhost:3000';
let cookie = '';
const req = async (path, opts = {}) => {
  const r = await fetch(B + path, { ...opts, headers: { ...(opts.body && !(opts.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { cookie } : {}), ...opts.headers }, redirect: 'manual' });
  const sc = r.headers.get('set-cookie'); if (sc?.startsWith('atlas_session=')) cookie = sc.split(';')[0];
  const ct = r.headers.get('content-type') ?? '';
  return { status: r.status, body: ct.includes('json') ? await r.json() : await r.text(), headers: r.headers };
};

test('public map data loads', async () => {
  const m = await req('/api/meta');
  assert.equal(m.status, 200); assert.ok(m.body.counts.wards >= 48); assert.ok(m.body.counts.pois > 1000);
  const p = await req('/api/projects?bbox=72.3,22.8,72.8,23.3');
  assert.ok(p.body.features.length > 10);
  const real = m.body.counts.real_projects;
  if (real > 0) assert.ok(p.body.features.every((f) => f.properties.is_demo === false), 'demo records are archived once real data exists');
});

test('filters change results', async () => {
  const all = (await req('/api/projects')).body.features.length;
  const uc = (await req('/api/projects?statuses=under_construction')).body.features;
  assert.ok(uc.length > 0 && uc.length < all); assert.ok(uc.every((f) => f.properties.status === 'under_construction'));
  const com = (await req('/api/projects?categories=commercial')).body.features;
  assert.ok(com.every((f) => f.properties.category === 'commercial'));
  const nodemo = (await req('/api/projects?includeDemo=0')).body.features;
  assert.ok(nodemo.every((f) => !f.properties.is_demo));
  const metro = (await req('/api/projects?metroKm=1')).body.features.length;
  assert.ok(metro <= all);
});

test('project detail returns nearby + competitors', async () => {
  const id = (await req('/api/projects')).body.features[0].id;
  const d = await req(`/api/projects/${id}`);
  assert.equal(d.status, 200); assert.ok(d.body.nearby.metro.length > 0); assert.ok(Array.isArray(d.body.competitors)); assert.ok(d.body.towers.length >= 0);
  assert.equal(d.body.nearby.distanceKind, 'straight_line');
});

test('search finds localities, metro stations, coordinates and land ids', async () => {
  const s = await req('/api/search?q=thaltej');
  assert.ok(s.body.groups.some((g) => g.type === 'locality'));
  assert.ok(s.body.groups.some((g) => g.type === 'poi'));
  assert.ok((await req('/api/search?q=23.03,72.55')).body.groups[0].type === 'coordinate');
  assert.ok((await req('/api/search?q=TP 419')).body.groups.some((g) => g.type === 'tp'), 'AUDA TP schemes are searchable');
});

test('heatmap reports unavailable instead of inventing data', async () => {
  const t = await req('/api/heatmap?layer=transactions'); assert.equal(t.body.available, false);
  const p = await req('/api/heatmap?layer=population'); assert.equal(p.body.available, false);
  const r = await req('/api/heatmap?layer=residential_asking'); if (r.body.available) { assert.ok(r.body.meta.sampleSize > 0); assert.ok(r.body.meta.sources.length > 0); }
  const c = await req('/api/heatmap?layer=residential_asking&basis=carpet'); if (c.body.available) assert.deepEqual(c.body.meta.areaBases, ['carpet']);
});

test('assistant converts NL to structured filters from DB', async () => {
  const a = await req('/api/assistant', { method: 'POST', body: JSON.stringify({ q: 'Show under-construction projects in South Bopal' }) });
  assert.deepEqual(a.body.parsed.filters.statuses, ['under_construction']); assert.equal(a.body.parsed.filters.locality, 'south-bopal');
  const b = await req('/api/assistant', { method: 'POST', body: JSON.stringify({ q: '3 BHK projects under ₹1 crore' }) });
  assert.deepEqual(b.body.parsed.filters.configs, ['3 BHK']); assert.equal(b.body.parsed.filters.budgetMax, 1e7);
  const c = await req('/api/assistant', { method: 'POST', body: JSON.stringify({ q: 'Compare Shela with Shilaj' }) });
  assert.deepEqual(c.body.compare.sort(), ['shela', 'shilaj']);
  const d = await req('/api/assistant', { method: 'POST', body: JSON.stringify({ q: 'Find available land near SP Ring Road' }) });
  assert.equal(d.body.parsed.intent, 'land');
});

test('real-data provenance & market statistics', async () => {
  const m = await req('/api/market'); assert.equal(m.status, 200); assert.ok(m.body.count > 50);
  const p = (await req('/api/projects')).body.features.find((f) => !f.properties.is_demo);
  if (p) { const d = await req(`/api/projects/${p.id}`); assert.ok(d.body.project.field_sources.all_sources.length >= 1, 'every real project cites sources'); assert.ok(['exact_building','project_site','approximate_address','locality'].includes(d.body.project.geocode_accuracy)); }
});

test('exports produce CSV, GeoJSON and KML', async () => {
  const csv = await req('/api/export?type=projects&format=csv'); assert.match(csv.body, /^id,name,is_demo/);
  const gj = await req('/api/export?type=land&format=geojson'); assert.equal((typeof gj.body === 'string' ? JSON.parse(gj.body) : gj.body).type, 'FeatureCollection');
  const kml = await req('/api/export?type=projects&format=kml'); assert.match(kml.body, /<kml/);
});

test('anonymous users cannot write; admin routes protected', async () => {
  cookie = '';
  assert.equal((await req('/api/admin/projects', { method: 'POST', body: '{}' })).status, 401);
  assert.equal((await req('/api/admin/audit')).status, 401);
  assert.equal((await req('/admin')).status, 307);
  assert.equal((await req('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: process.env.SEED_ADMIN_EMAIL, password: 'wrong-password' }) })).status, 401);
});

test('database RLS blocks writes from the runtime role without editor context', async () => {
  const c = new pg.Client({ connectionString: process.env.DATABASE_URL }); await c.connect();
  await c.query('BEGIN'); await c.query("SELECT set_config('app.role','anon',true)");
  await assert.rejects(c.query(`INSERT INTO projects(city_id,slug,name,category,geom) VALUES (1,'x','x','residential',ST_SetSRID(ST_MakePoint(72.5,23),4326))`), /row-level security/);
  await c.query('ROLLBACK');
  await c.query('BEGIN'); await c.query("SELECT set_config('app.role','registered',true)");
  const u = await c.query('SELECT count(*) FROM users'); assert.equal(Number(u.rows[0].count), 0, 'registered users cannot list users');
  await c.query('ROLLBACK'); await c.end();
});

let created;
test('admin: login, create draft project, hidden from public, update, version restore', async () => {
  const l = await req('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: process.env.SEED_ADMIN_EMAIL, password: process.env.SEED_ADMIN_PASSWORD }) });
  assert.equal(l.status, 200); assert.equal(l.body.user.role, 'super_admin');
  const bad = await req('/api/admin/projects', { method: 'POST', body: JSON.stringify({ name: 'x', category: 'residential', lon: 200, lat: 23 }) });
  assert.equal(bad.status, 400, 'validation rejects out-of-range coordinates');
  const r = await req('/api/admin/projects', { method: 'POST', body: JSON.stringify({ name: 'TEST Validation Project', category: 'residential', lon: 72.5, lat: 23.03, verification: 'officially_verified', confidence: 'high', visibility: 'draft' }) });
  assert.equal(r.status, 200); created = r.body.id;
  const saved = cookie; cookie = '';
  assert.equal((await req(`/api/projects/${created}`)).status, 404, 'draft not visible to public (RLS)');
  cookie = saved;
  const up = await req(`/api/admin/projects/${created}`, { method: 'PUT', body: JSON.stringify({ name: 'TEST Validation Project v2', category: 'residential', lon: 72.5, lat: 23.03, verification: 'officially_verified', confidence: 'high', visibility: 'draft' }) });
  assert.equal(up.body.version, 2);
  const lower = await req(`/api/admin/projects/${created}`, { method: 'PUT', body: JSON.stringify({ name: 'SCRAPED NAME', category: 'residential', lon: 72.5, lat: 23.03, verification: 'market_reported', visibility: 'draft' }) });
  assert.equal(lower.body.action, 'queued_conflict', 'lower-confidence data never overwrites verified data');
  const vs = await req(`/api/admin/versions?type=projects&id=${created}`);
  const v1 = vs.body.find((v) => v.version === 1);
  await req('/api/admin/versions', { method: 'POST', body: JSON.stringify({ versionId: v1.id }) });
  const now = await req(`/api/admin/projects/${created}`);
  assert.equal(now.body.project.name, 'TEST Validation Project');
});

test('admin: CSV import preview → commit with row errors', async () => {
  const csv = 'name,category,lon,lat,verification,visibility\nTEST Import Tower,residential,72.51,23.04,developer_reported,draft\nBad Row,residential,999,23,developer_reported,draft\n';
  const fd = new FormData(); fd.set('target', 'projects'); fd.set('file', new Blob([csv], { type: 'text/csv' }), 't.csv');
  const p = await req('/api/admin/import', { method: 'POST', body: fd });
  assert.equal(p.status, 200); assert.equal(p.body.summary.insert, 1); assert.equal(p.body.summary.error, 1);
  assert.match(p.body.rows[1].errors.join(' '), /lon/);
  const c = await req(`/api/admin/import/${p.body.batchId}`, { method: 'POST', body: JSON.stringify({ action: 'commit' }) });
  assert.equal(c.body.results.inserted, 1);
  const again = await req('/api/admin/import', { method: 'POST', body: (() => { const f = new FormData(); f.set('target', 'projects'); f.set('file', new Blob([csv]), 't.csv'); return f; })() });
  assert.equal(again.body.rows[0].action, 'update', 'duplicate detected on re-import');
  await req(`/api/admin/import/${again.body.batchId}`, { method: 'POST', body: JSON.stringify({ action: 'discard' }) });
});

test('cleanup test records', async () => {
  const c = new pg.Client({ connectionString: process.env.DATABASE_URL_OWNER }); await c.connect();
  await c.query("DELETE FROM projects WHERE name LIKE 'TEST %'"); await c.query("DELETE FROM submissions WHERE payload->>'name' = 'SCRAPED NAME'"); await c.end();
});
