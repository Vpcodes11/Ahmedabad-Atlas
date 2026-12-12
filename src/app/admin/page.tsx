'use client';
import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/fetcher';
import { Btn, Input, Select, Field, Callout, DemoBadge, VerBadge, cx } from '@/components/ui';
import { VERIFICATION } from '@/lib/shared/vocab';

const TABS = ['Dashboard', 'Data coverage', 'Projects', 'Land', 'Developers', 'Import', 'Review queue', 'Users', 'Audit log'] as const;
type T = (typeof TABS)[number];

export default function Admin() {
  const [tab, setTab] = useState<T>('Dashboard');
  const [me, setMe] = useState<any>(null);
  useEffect(() => { api('/api/auth/me').then((r) => setMe(r.user)); }, []);
  const canEdit = me && ['super_admin', 'admin', 'data_editor'].includes(me.role);
  const isAdmin = me && ['super_admin', 'admin'].includes(me.role);
  return (
    <main className="min-h-screen bg-ink-950 text-ink-100">
      <header className="flex items-center justify-between border-b border-white/[0.06] px-6 py-3">
        <div className="flex items-center gap-3"><a href="/" className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-emerald-400 to-cyan-500 font-mono font-bold text-ink-950">A</a><div><div className="text-sm font-semibold text-white">Admin control centre</div><div className="text-2xs text-ink-400">{me?.email} · {me?.role?.replace('_', ' ')}</div></div></div>
        <div className="flex gap-2"><a href="/" className="text-xs text-ink-300 hover:text-white">Open map</a><button className="text-xs text-ink-300 hover:text-white" onClick={async () => { await api('/api/auth/logout', { method: 'POST' }); location.href = '/login'; }}>Sign out</button></div>
      </header>
      <div className="flex">
        <nav className="w-48 shrink-0 border-r border-white/[0.06] p-3">{TABS.filter((t) => (t === 'Users' || t === 'Audit log' ? isAdmin : t === 'Import' || t === 'Review queue' ? canEdit : true)).map((t) =>
          <button key={t} onClick={() => setTab(t)} className={cx('mb-0.5 block w-full rounded-md px-3 py-1.5 text-left text-[13px]', tab === t ? 'bg-white/[0.08] text-white' : 'text-ink-300 hover:bg-white/[0.04]')} data-testid={`admin-tab-${t}`}>{t}</button>)}</nav>
        <section className="min-w-0 flex-1 p-6">
          {tab === 'Dashboard' && <Dashboard />}
          {tab === 'Data coverage' && <Coverage />}
          {tab === 'Projects' && <Projects canEdit={!!canEdit} />}
          {tab === 'Land' && <Land canEdit={!!canEdit} />}
          {tab === 'Developers' && <Developers canEdit={!!canEdit} />}
          {tab === 'Import' && <Import />}
          {tab === 'Review queue' && <Review />}
          {tab === 'Users' && <Users />}
          {tab === 'Audit log' && <Audit />}
        </section>
      </div>
    </main>
  );
}

function Dashboard() {
  const [s, setS] = useState<any>(null);
  useEffect(() => { api('/api/admin/stats').then(setS); }, []);
  if (!s) return null;
  return <div>
    <h1 className="text-xl font-semibold text-white">Data health</h1>
    <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-5">{Object.entries(s).filter(([k]) => k !== 'last_activity').map(([k, v]) => <div key={k} className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3"><div className="text-2xs uppercase tracking-wider text-ink-400">{k.replace(/_/g, ' ')}</div><div className="mt-1 font-mono text-xl text-white">{String(v)}</div></div>)}</div>
    <div className="mt-6 max-w-2xl space-y-3"><Callout>Verified data enters through <b>Import</b> (CSV, Excel, GeoJSON, KML) or the edit forms. Every import gets a preview with row-level validation, duplicate detection and a check against lower-confidence overwrites before anything is published.</Callout>
      <Callout tone="demo">Remove all demo records by re-seeding with <code className="font-mono">npm run db:seed:nodemo</code> once real data is loaded, or archive them individually.</Callout></div>
  </div>;
}

// ------------------------------------------------------------------ map picker
function MapPicker({ lon, lat, onPoint, polygon, onPolygon }: { lon?: number; lat?: number; onPoint: (lon: number, lat: number) => void; polygon?: any; onPolygon?: (g: any) => void }) {
  const ref = useRef<HTMLDivElement>(null); const mapR = useRef<any>(null); const mode = useRef<'point' | 'poly'>('point'); const pts = useRef<number[][]>([]);
  const [m, setM] = useState<'point' | 'poly'>('point');
  useEffect(() => {
    let map: any;
    (async () => {
      const ml = await import('maplibre-gl');
      try { ml.setWorkerUrl(new URL('/maplibre/maplibre-gl-worker.mjs', window.location.origin).toString()); } catch {}
      map = new ml.Map({ container: ref.current!, style: 'https://tiles.openfreemap.org/styles/liberty', center: [lon ?? 72.55, lat ?? 23.03], zoom: lon ? 15 : 11 });
      mapR.current = map;
      const marker = new ml.Marker({ color: '#10b981', draggable: true }); if (lon && lat) marker.setLngLat([lon, lat]).addTo(map);
      marker.on('dragend', () => { const p = marker.getLngLat(); onPoint(+p.lng.toFixed(6), +p.lat.toFixed(6)); });
      map.on('load', () => {
        map.addSource('poly', { type: 'geojson', data: polygon ? { type: 'Feature', geometry: polygon, properties: {} } : { type: 'FeatureCollection', features: [] } });
        map.addLayer({ id: 'poly-f', type: 'fill', source: 'poly', paint: { 'fill-color': '#22d3ee', 'fill-opacity': 0.25 } });
        map.addLayer({ id: 'poly-l', type: 'line', source: 'poly', paint: { 'line-color': '#0891b2', 'line-width': 2 } });
      });
      map.on('click', (e: any) => {
        if (mode.current === 'point') { marker.setLngLat(e.lngLat).addTo(map); onPoint(+e.lngLat.lng.toFixed(6), +e.lngLat.lat.toFixed(6)); return; }
        pts.current.push([e.lngLat.lng, e.lngLat.lat]);
        const g = pts.current.length > 2 ? { type: 'Polygon', coordinates: [[...pts.current, pts.current[0]]] } : { type: 'LineString', coordinates: pts.current };
        map.getSource('poly')?.setData({ type: 'Feature', geometry: g, properties: {} });
        if (pts.current.length > 2) onPolygon?.(g);
      });
    })();
    return () => map?.remove();
  }, []);
  return <div>
    <div className="mb-1 flex gap-1 text-xs"><button type="button" onClick={() => { mode.current = 'point'; setM('point'); }} className={cx('rounded px-2 py-1', m === 'point' ? 'bg-white/10' : 'text-ink-400')}>Position marker</button>
      {onPolygon && <><button type="button" onClick={() => { mode.current = 'poly'; setM('poly'); pts.current = []; }} className={cx('rounded px-2 py-1', m === 'poly' ? 'bg-white/10' : 'text-ink-400')}>Draw boundary</button>
        <button type="button" onClick={() => { pts.current = []; mapR.current?.getSource('poly')?.setData({ type: 'FeatureCollection', features: [] }); onPolygon(null); }} className="rounded px-2 py-1 text-ink-400">Clear boundary</button></>}</div>
    <div ref={ref} className="h-72 overflow-hidden rounded-lg border border-white/10" />
  </div>;
}

// ------------------------------------------------------------------ generic form helpers
function useForm(init: any) { const [v, setV] = useState<any>(init); return { v, setV, f: (k: string) => ({ value: v[k] ?? '', onChange: (e: any) => setV((x: any) => ({ ...x, [k]: e.target.value })) }) }; }
const ProvFields = ({ f }: { f: (k: string) => any }) => <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
  <Field label="Verification"><Select {...f('verification')}>{Object.entries(VERIFICATION).map(([k, x]) => <option key={k} value={k}>{x.label}</option>)}</Select></Field>
  <Field label="Confidence"><Select {...f('confidence')}><option>high</option><option>medium</option><option>low</option></Select></Field>
  <Field label="Source code" hint="e.g. gujrera, auda, osm"><Input {...f('source_code')} /></Field>
  <Field label="Retrieved on"><Input type="date" {...f('retrieved_on')} /></Field>
  <div className="col-span-2 md:col-span-4"><Field label="Source URL / document reference"><Input {...f('source_url')} /></Field></div></div>;

function Result({ r }: { r: any }) {
  if (!r) return null;
  if (r.error) return <div className="mt-3 rounded border border-red-500/30 bg-red-500/10 p-2 text-xs text-red-200" data-testid="form-error">{r.error}{r.issues && <ul className="mt-1 list-disc pl-4">{r.issues.map((i: any, n: number) => <li key={n}>{i.path?.join('.')}: {i.message}</li>)}</ul>}</div>;
  return <div className="mt-3 rounded border border-emerald-500/30 bg-emerald-500/10 p-2 text-xs text-emerald-200" data-testid="form-ok">{r.action === 'queued_conflict' ? `Not applied: incoming data has lower verification than the stored record. Queued for review as submission #${r.submissionId}.` : `Saved (${r.action}${r.version ? `, version ${r.version}` : ''}).`}</div>;
}

// ------------------------------------------------------------------ projects
function Projects({ canEdit }: { canEdit: boolean }) {
  const [rows, setRows] = useState<any[]>([]); const [q, setQ] = useState(''); const [edit, setEdit] = useState<string | 'new' | null>(null);
  const load = () => api(`/api/admin/projects${q ? `?q=${encodeURIComponent(q)}` : ''}`).then((r) => setRows(r.features));
  useEffect(() => { load(); }, [q]);
  if (edit) return <ProjectForm id={edit === 'new' ? null : edit} onDone={() => { setEdit(null); load(); }} canEdit={canEdit} />;
  return <div>
    <div className="flex items-center justify-between"><h1 className="text-xl font-semibold text-white">Projects</h1>{canEdit && <Btn variant="primary" onClick={() => setEdit('new')} data-testid="new-project">New project</Btn>}</div>
    <Input className="mt-3 max-w-sm" placeholder="Search name or RERA" value={q} onChange={(e) => setQ(e.target.value)} />
    <table className="mt-3 w-full text-[13px]"><thead><tr className="text-left text-2xs uppercase tracking-wider text-ink-500"><th className="py-2">Name</th><th>Locality</th><th>Status</th><th>Verification</th><th>Visibility</th><th /></tr></thead>
      <tbody>{rows.map((f) => { const p = f.properties; return <tr key={p.id} className="border-t border-white/[0.05]"><td className="py-2">{p.name} {p.is_demo && <DemoBadge />}</td><td className="text-ink-300">{p.locality}</td><td className="capitalize text-ink-300">{p.status.replace('_', ' ')}</td><td><VerBadge v={p.verification} compact /></td><td className="text-ink-400">{p.visibility}</td>
        <td className="text-right"><Btn size="sm" variant="outline" onClick={() => setEdit(p.id)}>{canEdit ? 'Edit' : 'View'}</Btn></td></tr>; })}</tbody></table>
  </div>;
}

function ProjectForm({ id, onDone, canEdit }: { id: string | null; onDone: () => void; canEdit: boolean }) {
  const { v, setV, f } = useForm({ category: 'residential', status: 'unknown', visibility: 'draft', verification: 'unavailable', confidence: 'low' });
  const [versions, setVersions] = useState<any[]>([]); const [res, setRes] = useState<any>(null); const [loaded, setLoaded] = useState(!id);
  const [obs, setObs] = useState<any>({ type: 'price', price_kind: 'asking', rate_unit: 'per_sqft', area_basis: 'carpet', inventory_kind: 'developer_reported_bookings', verification: 'developer_reported', confidence: 'medium' });
  const [file, setFile] = useState<File | null>(null); const [docKind, setDocKind] = useState('brochure');
  const loadOne = () => id && api(`/api/admin/projects/${id}`).then((r) => {
    const p = r.project;
    setV({ ...p, configurations: p.configurations?.join('|'), amenities: p.amenities?.join('|'), launch_date: p.launch_date?.slice(0, 10), expected_completion: p.expected_completion?.slice(0, 10), actual_completion: p.actual_completion?.slice(0, 10), possession_date: p.possession_date?.slice(0, 10), retrieved_on: p.retrieved_on?.slice(0, 10), source_published_on: p.source_published_on?.slice(0, 10) });
    setVersions(r.versions); setLoaded(true);
  });
  useEffect(() => { loadOne(); }, [id]);
  async function save(e: React.FormEvent) {
    e.preventDefault(); setRes(null);
    const body = { ...v, footprint_geojson: v.footprint_geojson ?? undefined };
    for (const k of ['id', 'slug', 'city_id', 'developer_id', 'locality_id', 'source_id', 'version', 'created_at', 'updated_at', 'last_verified_at', 'geom', 'footprint']) delete body[k];
    try { const r = await api(id ? `/api/admin/projects/${id}` : '/api/admin/projects', { method: id ? 'PUT' : 'POST', body: JSON.stringify(body) }); setRes(r); if (id) loadOne(); }
    catch (err: any) { setRes({ error: err.message, issues: err.body?.issues }); }
  }
  if (!loaded) return <p>Loading…</p>;
  return <form onSubmit={save} className="max-w-4xl space-y-5" data-testid="project-form">
    <div className="flex items-center justify-between"><h1 className="text-xl font-semibold text-white">{id ? `Edit · ${v.name}` : 'New project'}</h1><Btn type="button" variant="ghost" onClick={onDone}>← Back</Btn></div>
    {v.is_demo && <Callout tone="demo">This is a demo record.</Callout>}
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
      <Field label="Name *"><Input required {...f('name')} data-testid="pf-name" /></Field>
      <Field label="Developer slug"><Input {...f('developer_slug')} /></Field>
      <Field label="Locality slug" hint="Blank = nearest locality within 4 km"><Input {...f('locality_slug')} /></Field>
      <Field label="Category"><Select {...f('category')}>{['residential', 'commercial', 'mixed_use', 'industrial', 'plotted', 'other'].map((x) => <option key={x}>{x}</option>)}</Select></Field>
      <Field label="Status"><Select {...f('status')}>{['completed', 'under_construction', 'upcoming', 'delayed', 'stalled', 'inactive', 'unknown'].map((x) => <option key={x}>{x}</option>)}</Select></Field>
      <Field label="Status verified?"><Select value={v.status_verified ? 'true' : 'false'} onChange={(e) => setV({ ...v, status_verified: e.target.value === 'true' })}><option value="false">No</option><option value="true">Yes (needed for red delayed/stalled)</option></Select></Field>
      <Field label="RERA number"><Input {...f('rera_number')} /></Field><Field label="RERA status"><Input {...f('rera_status')} /></Field><Field label="Website"><Input {...f('website')} /></Field>
      <Field label="Launch date"><Input type="date" {...f('launch_date')} /></Field><Field label="Expected completion"><Input type="date" {...f('expected_completion')} /></Field><Field label="Possession"><Input type="date" {...f('possession_date')} /></Field>
      <Field label="Land area m²"><Input type="number" {...f('land_area_sqm')} /></Field><Field label="Towers"><Input type="number" {...f('towers_count')} /></Field><Field label="Max floors"><Input type="number" {...f('floors_max')} /></Field>
      <Field label="Total units"><Input type="number" {...f('total_units')} /></Field><Field label="Residential units"><Input type="number" {...f('residential_units')} /></Field><Field label="Commercial units"><Input type="number" {...f('commercial_units')} /></Field>
      <Field label="Configurations (| separated)"><Input {...f('configurations')} placeholder="2 BHK|3 BHK" /></Field><Field label="Amenities (| separated)"><Input {...f('amenities')} /></Field><Field label="Parking"><Input {...f('parking')} /></Field>
      <Field label="Architect"><Input {...f('architect')} /></Field><Field label="Contractor"><Input {...f('contractor')} /></Field><Field label="Visibility"><Select {...f('visibility')}>{['draft', 'public', 'private', 'archived'].map((x) => <option key={x}>{x}</option>)}</Select></Field>
      <Field label="Business phone"><Input {...f('phone')} /></Field><Field label="Business email"><Input {...f('email')} /></Field><Field label="Business WhatsApp"><Input {...f('whatsapp')} /></Field>
      <div className="col-span-2 md:col-span-3"><Field label="Address"><Input {...f('address')} /></Field></div>
      <div className="col-span-2 md:col-span-3"><Field label="Sales office address"><Input {...f('sales_office_address')} /></Field></div>
    </div>
    <div><div className="mb-1 grid grid-cols-2 gap-3 md:w-1/2"><Field label="Longitude *"><Input required type="number" step="any" {...f('lon')} data-testid="pf-lon" /></Field><Field label="Latitude *"><Input required type="number" step="any" {...f('lat')} data-testid="pf-lat" /></Field></div>
      <MapPicker lon={v.lon ? +v.lon : undefined} lat={v.lat ? +v.lat : undefined} onPoint={(lon, lat) => setV((x: any) => ({ ...x, lon, lat }))} polygon={v.footprint_geojson} onPolygon={(g) => setV((x: any) => ({ ...x, footprint_geojson: g }))} /></div>
    <div><h3 className="mb-2 text-sm font-semibold text-white">Provenance</h3><ProvFields f={f} /></div>
    <Field label="Change note (stored with version)"><Input {...f('change_note')} /></Field>
    {canEdit && <div className="flex gap-2"><Btn variant="primary" data-testid="pf-save">Save</Btn>{id && <Btn type="button" variant="danger" onClick={async () => { if (confirm('Archive this project? It can be restored from versions.')) { await api(`/api/admin/projects/${id}`, { method: 'DELETE' }); onDone(); } }}>Archive</Btn>}</div>}
    <Result r={res} />
    {id && canEdit && <div className="rounded-lg border border-white/[0.06] p-4">
      <h3 className="text-sm font-semibold text-white">Add observation</h3>
      <div className="mt-2 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Field label="Type"><Select value={obs.type} onChange={(e) => setObs({ ...obs, type: e.target.value })}><option value="price">Price</option><option value="inventory">Inventory</option></Select></Field>
        <Field label="Observed on"><Input type="date" value={obs.observed_on ?? ''} onChange={(e) => setObs({ ...obs, observed_on: e.target.value })} /></Field>
        {obs.type === 'price' ? <>
          <Field label="Kind"><Select value={obs.price_kind} onChange={(e) => setObs({ ...obs, price_kind: e.target.value })}>{['asking', 'transaction', 'launch', 'rental', 'maintenance', 'other_charge'].map((x) => <option key={x}>{x}</option>)}</Select></Field>
          <Field label="Area basis"><Select value={obs.area_basis} onChange={(e) => setObs({ ...obs, area_basis: e.target.value })}>{['carpet', 'builtup', 'super_builtup', 'plot', 'unknown'].map((x) => <option key={x}>{x}</option>)}</Select></Field>
          <Field label="Rate"><Input type="number" value={obs.rate ?? ''} onChange={(e) => setObs({ ...obs, rate: e.target.value })} /></Field>
          <Field label="Rate unit"><Select value={obs.rate_unit} onChange={(e) => setObs({ ...obs, rate_unit: e.target.value })}>{['per_sqft', 'per_sqyd', 'per_sqm', 'per_month'].map((x) => <option key={x}>{x}</option>)}</Select></Field>
          <Field label="Min amount ₹"><Input type="number" value={obs.amount_min ?? ''} onChange={(e) => setObs({ ...obs, amount_min: e.target.value })} /></Field>
          <Field label="Max amount ₹"><Input type="number" value={obs.amount_max ?? ''} onChange={(e) => setObs({ ...obs, amount_max: e.target.value })} /></Field>
        </> : <>
          <Field label="Kind"><Select value={obs.inventory_kind} onChange={(e) => setObs({ ...obs, inventory_kind: e.target.value })}>{['advertised_availability', 'developer_reported_bookings', 'registered_sales'].map((x) => <option key={x}>{x}</option>)}</Select></Field>
          <Field label="Total"><Input type="number" value={obs.total_units ?? ''} onChange={(e) => setObs({ ...obs, total_units: e.target.value })} /></Field>
          <Field label="Booked"><Input type="number" value={obs.booked_units ?? ''} onChange={(e) => setObs({ ...obs, booked_units: e.target.value })} /></Field>
          <Field label="Available"><Input type="number" value={obs.available_units ?? ''} onChange={(e) => setObs({ ...obs, available_units: e.target.value })} /></Field>
        </>}
        <Field label="Verification"><Select value={obs.verification} onChange={(e) => setObs({ ...obs, verification: e.target.value })}>{Object.keys(VERIFICATION).map((k) => <option key={k}>{k}</option>)}</Select></Field>
        <Field label="Source URL"><Input value={obs.source_url ?? ''} onChange={(e) => setObs({ ...obs, source_url: e.target.value })} /></Field>
      </div>
      <Btn type="button" className="mt-3" variant="outline" onClick={async () => { try { await api(`/api/admin/projects/${id}/observations`, { method: 'POST', body: JSON.stringify(obs) }); setRes({ action: 'observation added' }); } catch (err: any) { setRes({ error: err.message, issues: err.body?.issues }); } }}>Add observation</Btn>
      <h3 className="mt-5 text-sm font-semibold text-white">Upload brochure / image / plan</h3>
      <div className="mt-2 flex flex-wrap items-end gap-2"><input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="text-xs" />
        <Select className="w-44" value={docKind} onChange={(e) => setDocKind(e.target.value)}>{['image', 'rendering', 'construction_photo', 'brochure', 'floorplan', 'masterplan', 'approved_plan', 'registration', 'other'].map((x) => <option key={x}>{x}</option>)}</Select>
        <Btn type="button" variant="outline" disabled={!file} onClick={async () => { const fd = new FormData(); fd.set('file', file!); fd.set('subject_type', 'project'); fd.set('subject_id', id); fd.set('kind', docKind); try { await api('/api/admin/upload', { method: 'POST', body: fd }); setRes({ action: 'document uploaded' }); } catch (err: any) { setRes({ error: err.message }); } }}>Upload</Btn></div>
    </div>}
    {id && <div><h3 className="text-sm font-semibold text-white">Version history</h3>
      {versions.length === 0 ? <p className="text-xs text-ink-400">No previous versions.</p> : <table className="mt-2 w-full text-xs"><tbody>{versions.map((x) => <tr key={x.id} className="border-t border-white/[0.05]"><td className="py-1.5 font-mono">v{x.version}</td><td>{new Date(x.changed_at).toLocaleString('en-IN')}</td><td className="text-ink-400">{x.email}</td><td className="text-ink-400">{x.change_note}</td>
        <td className="text-right">{canEdit && <Btn type="button" size="sm" variant="outline" onClick={async () => { await api('/api/admin/versions', { method: 'POST', body: JSON.stringify({ versionId: x.id }) }); loadOne(); setRes({ action: `restored v${x.version}` }); }}>Restore</Btn>}</td></tr>)}</tbody></table>}</div>}
  </form>;
}

// ------------------------------------------------------------------ land
function Land({ canEdit }: { canEdit: boolean }) {
  const [rows, setRows] = useState<any[]>([]); const [edit, setEdit] = useState<string | null>(null);
  const load = () => api('/api/admin/land').then(setRows); useEffect(() => { load(); }, []);
  if (edit) return <LandForm id={edit === 'new' ? null : edit} onDone={() => { setEdit(null); load(); }} canEdit={canEdit} />;
  return <div><div className="flex justify-between"><h1 className="text-xl font-semibold text-white">Land parcels</h1>{canEdit && <Btn variant="primary" onClick={() => setEdit('new')}>New parcel</Btn>}</div>
    <table className="mt-4 w-full text-[13px]"><tbody>{rows.map((r) => <tr key={r.id} className="border-t border-white/[0.05]"><td className="py-2">Survey {r.survey_no ?? '—'} {r.is_demo && <DemoBadge />}</td><td className="text-ink-300">{r.village}</td><td className="text-ink-300">{r.locality}</td><td className="font-mono">{r.area_sqm} m²</td><td><VerBadge v={r.verification} compact /></td><td className="text-right"><Btn size="sm" variant="outline" onClick={() => setEdit(r.id)}>Edit</Btn></td></tr>)}</tbody></table></div>;
}
function LandForm({ id, onDone, canEdit }: { id: string | null; onDone: () => void; canEdit: boolean }) {
  const { v, setV, f } = useForm({ land_use: 'unknown', visibility: 'draft', verification: 'unavailable', confidence: 'low', boundary_kind: 'none' });
  const [res, setRes] = useState<any>(null); const [ok, setOk] = useState(!id);
  useEffect(() => { if (id) api(`/api/admin/land/${id}`).then((r) => { const p = r.parcel; setV({ ...p, listing_status: p.listing?.status, asking_price: p.listing?.asking_price, rate: p.listing?.rate, rate_unit: p.listing?.rate_unit, contact_business_name: p.listing?.contact_business_name, retrieved_on: p.retrieved_on?.slice(0, 10) }); setOk(true); }); }, [id]);
  async function save(e: React.FormEvent) {
    e.preventDefault(); const b = { ...v }; for (const k of ['id', 'city_id', 'locality_id', 'source_id', 'version', 'created_at', 'updated_at', 'listing', 'centroid', 'geom']) delete b[k];
    try { setRes(await api(id ? `/api/admin/land/${id}` : '/api/admin/land', { method: id ? 'PUT' : 'POST', body: JSON.stringify(b) })); } catch (err: any) { setRes({ error: err.message, issues: err.body?.issues }); }
  }
  if (!ok) return <p>Loading…</p>;
  return <form onSubmit={save} className="max-w-4xl space-y-4"><div className="flex justify-between"><h1 className="text-xl font-semibold text-white">{id ? 'Edit parcel' : 'New parcel'}</h1><Btn type="button" variant="ghost" onClick={onDone}>← Back</Btn></div>
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {['survey_no', 'block_no', 'tp_scheme', 'original_plot_no', 'final_plot_no', 'village', 'locality_slug', 'zoning', 'na_status', 'ownership_type'].map((k) => <Field key={k} label={k.replace(/_/g, ' ')}><Input {...f(k)} /></Field>)}
      <Field label="Land use"><Select {...f('land_use')}>{['residential', 'commercial', 'industrial', 'agricultural', 'mixed', 'institutional', 'unknown'].map((x) => <option key={x}>{x}</option>)}</Select></Field>
      <Field label="FSI"><Input type="number" step="any" {...f('fsi')} /></Field><Field label="Road width m"><Input type="number" {...f('road_width_m')} /></Field><Field label="Road frontage m"><Input type="number" {...f('road_frontage_m')} /></Field>
      <Field label="Boundary kind"><Select {...f('boundary_kind')}>{['none', 'official', 'surveyed', 'user_uploaded', 'approximate'].map((x) => <option key={x}>{x}</option>)}</Select></Field>
      <Field label="Listing status"><Select {...f('listing_status')}><option value="">—</option>{['available', 'under_offer', 'sold', 'withdrawn'].map((x) => <option key={x}>{x}</option>)}</Select></Field>
      <Field label="Asking price ₹"><Input type="number" {...f('asking_price')} /></Field><Field label="Rate ₹"><Input type="number" {...f('rate')} /></Field>
      <Field label="Rate unit"><Select {...f('rate_unit')}><option value="">—</option>{['per_sqyd', 'per_sqft', 'per_sqm', 'per_acre'].map((x) => <option key={x}>{x}</option>)}</Select></Field>
      <Field label="Seller / broker business"><Input {...f('contact_business_name')} /></Field><Field label="Business phone"><Input {...f('contact_phone')} /></Field>
      <Field label="Visibility"><Select {...f('visibility')}>{['draft', 'public', 'private', 'archived'].map((x) => <option key={x}>{x}</option>)}</Select></Field>
    </div>
    <div className="grid grid-cols-2 gap-3 md:w-1/2"><Field label="Longitude"><Input type="number" step="any" {...f('lon')} /></Field><Field label="Latitude"><Input type="number" step="any" {...f('lat')} /></Field></div>
    <MapPicker lon={v.lon ? +v.lon : undefined} lat={v.lat ? +v.lat : undefined} onPoint={(lon, lat) => setV((x: any) => ({ ...x, lon, lat }))} polygon={v.geometry} onPolygon={(g) => setV((x: any) => ({ ...x, geometry: g, boundary_kind: g ? (x.boundary_kind === 'none' ? 'approximate' : x.boundary_kind) : x.boundary_kind }))} />
    <ProvFields f={f} />
    {canEdit && <div className="flex gap-2"><Btn variant="primary">Save</Btn>{id && <Btn type="button" variant="danger" onClick={async () => { await api(`/api/admin/land/${id}`, { method: 'DELETE' }); onDone(); }}>Archive</Btn>}</div>}
    <Result r={res} /></form>;
}

function Developers({ canEdit }: { canEdit: boolean }) {
  const [rows, setRows] = useState<any[]>([]); const { v, setV, f } = useForm({ visibility: 'public', verification: 'unavailable', confidence: 'low' }); const [res, setRes] = useState<any>(null); const [id, setId] = useState<number | null>(null);
  const load = () => api('/api/developers').then(setRows); useEffect(() => { load(); }, []);
  return <div className="grid gap-8 lg:grid-cols-2"><div><h1 className="text-xl font-semibold text-white">Developers</h1>
    <table className="mt-4 w-full text-[13px]"><tbody>{rows.map((d) => <tr key={d.id} className="border-t border-white/[0.05]"><td className="py-2">{d.name} {d.is_demo && <DemoBadge />}</td><td className="font-mono text-ink-400">{d.total}</td><td className="text-right">{canEdit && <Btn size="sm" variant="outline" onClick={async () => { const x = await api(`/api/admin/developers/${d.id}`); setV({ ...x, retrieved_on: x.retrieved_on?.slice(0, 10) }); setId(d.id); }}>Edit</Btn>}</td></tr>)}</tbody></table></div>
    {canEdit && <form className="space-y-3" onSubmit={async (e) => { e.preventDefault(); const b = { ...v }; for (const k of ['id', 'source_id', 'version', 'created_at', 'updated_at']) delete b[k]; try { setRes(await api(id ? `/api/admin/developers/${id}` : '/api/admin/developers', { method: id ? 'PUT' : 'POST', body: JSON.stringify(b) })); load(); } catch (err: any) { setRes({ error: err.message, issues: err.body?.issues }); } }}>
      <h2 className="font-semibold text-white">{id ? 'Edit developer' : 'Add developer'}</h2>
      <Field label="Name *"><Input required {...f('name')} /></Field><Field label="Slug"><Input {...f('slug')} /></Field><Field label="Website"><Input {...f('website')} /></Field>
      <div className="grid grid-cols-2 gap-3"><Field label="Business phone"><Input {...f('phone')} /></Field><Field label="Business email"><Input {...f('email')} /></Field></div>
      <Field label="Office address"><Input {...f('office_address')} /></Field><Field label="Description"><Input {...f('description')} /></Field>
      <ProvFields f={f} /><div className="flex gap-2"><Btn variant="primary">Save</Btn>{id && <Btn type="button" variant="ghost" onClick={() => { setId(null); setV({ visibility: 'public', verification: 'unavailable', confidence: 'low' }); }}>New</Btn>}</div><Result r={res} /></form>}
  </div>;
}

// ------------------------------------------------------------------ import
function Import() {
  const [target, setTarget] = useState('projects'); const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<any>(null); const [err, setErr] = useState<string | null>(null); const [done, setDone] = useState<any>(null); const [batches, setBatches] = useState<any[]>([]);
  const loadB = () => api('/api/admin/import').then(setBatches); useEffect(() => { loadB(); }, []);
  return <div className="space-y-4" data-testid="import-tab">
    <h1 className="text-xl font-semibold text-white">Bulk import</h1>
    <Callout>Templates with field documentation: <a className="underline" href="/templates/projects_template.csv">projects</a> · <a className="underline" href="/templates/land_template.csv">land</a> · <a className="underline" href="/templates/developers_template.csv">developers</a> · <a className="underline" href="/templates/price_observations_template.csv">prices</a> · <a className="underline" href="/templates/inventory_observations_template.csv">inventory</a> · <a className="underline" href="/templates/README.md">field guide</a>. CSV, XLSX, GeoJSON and KML accepted (max 5,000 rows).</Callout>
    <div className="flex flex-wrap items-end gap-3">
      <Field label="Target"><Select value={target} onChange={(e) => setTarget(e.target.value)} className="w-56" data-testid="import-target">{['projects', 'land', 'developers', 'price_observations', 'inventory_observations', 'boundaries'].map((x) => <option key={x}>{x}</option>)}</Select></Field>
      <input type="file" accept=".csv,.xlsx,.xls,.geojson,.json,.kml" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="text-xs" data-testid="import-file" />
      <Btn variant="primary" disabled={!file} data-testid="import-preview" onClick={async () => { setErr(null); setDone(null); const fd = new FormData(); fd.set('target', target); fd.set('file', file!); try { setPreview(await api('/api/admin/import', { method: 'POST', body: fd })); loadB(); } catch (e: any) { setErr(e.message); } }}>Validate & preview</Btn>
    </div>
    {err && <p className="text-sm text-red-300">{err}</p>}
    {preview && <div className="rounded-lg border border-white/[0.06] p-4" data-testid="import-report">
      <div className="flex flex-wrap items-center gap-3 text-sm"><b className="text-white">Batch #{preview.batchId}</b>{Object.entries(preview.summary).map(([k, n]) => <span key={k} className={cx('rounded px-2 py-0.5 text-xs', k === 'error' ? 'bg-red-500/15 text-red-300' : k === 'conflict' ? 'bg-amber-500/15 text-amber-200' : 'bg-emerald-500/15 text-emerald-200')}>{k}: {String(n)}</span>)}</div>
      <table className="mt-3 w-full text-xs"><thead><tr className="text-left text-ink-500"><th>Row</th><th>Action</th><th>Record</th><th>Issues</th></tr></thead><tbody>{preview.rows.map((r: any) => <tr key={r.row} className="border-t border-white/[0.05]"><td className="py-1 font-mono">{r.row}</td><td className={r.action === 'error' ? 'text-red-300' : r.action === 'conflict' ? 'text-amber-200' : 'text-emerald-300'}>{r.action}</td><td>{r.summary}</td><td className="text-ink-300">{r.errors?.join('; ')}</td></tr>)}</tbody></table>
      {!done && <div className="mt-3 flex gap-2"><Btn variant="primary" data-testid="import-commit" onClick={async () => { const r = await api(`/api/admin/import/${preview.batchId}`, { method: 'POST', body: JSON.stringify({ action: 'commit' }) }); setDone(r.results); loadB(); }}>Commit valid rows</Btn><Btn variant="ghost" onClick={async () => { await api(`/api/admin/import/${preview.batchId}`, { method: 'POST', body: JSON.stringify({ action: 'discard' }) }); setPreview(null); loadB(); }}>Discard</Btn></div>}
      {done && <p className="mt-3 text-sm text-emerald-300" data-testid="import-done">Committed: {JSON.stringify(done)}</p>}
    </div>}
    <h2 className="pt-4 font-semibold text-white">Recent batches</h2>
    <table className="w-full text-xs"><tbody>{batches.map((b) => <tr key={b.id} className="border-t border-white/[0.05]"><td className="py-1 font-mono">#{b.id}</td><td>{b.target}</td><td>{b.filename}</td><td>{b.status}</td><td className="text-ink-400">{JSON.stringify(b.results ?? b.summary)}</td><td className="text-ink-500">{b.email}</td></tr>)}</tbody></table>
  </div>;
}

function Review() {
  const [rows, setRows] = useState<any[]>([]); const load = () => api('/api/admin/submissions?status=pending').then(setRows); useEffect(() => { load(); }, []);
  return <div><h1 className="text-xl font-semibold text-white">Review queue</h1><p className="mt-1 text-sm text-ink-400">Public corrections and conflicts (lower-confidence updates blocked from overwriting verified data).</p>
    {rows.length === 0 && <p className="mt-6 text-sm text-ink-400">Nothing pending.</p>}
    {rows.map((s) => <div key={s.id} className="mt-3 rounded-lg border border-white/[0.06] p-3 text-xs"><div className="flex justify-between"><b className="text-white">#{s.id} · {s.kind} · {s.subject_type} {s.subject_id}</b><span className="text-ink-400">{s.submitted_by_email} · {new Date(s.created_at).toLocaleString('en-IN')}</span></div>
      <p className="mt-1 text-amber-200">{s.note}</p><pre className="mt-2 max-h-40 overflow-auto rounded bg-black/30 p-2">{JSON.stringify(s.payload, null, 1)}</pre>
      <div className="mt-2 flex gap-2"><Btn size="sm" variant="primary" onClick={async () => { await api(`/api/admin/submissions/${s.id}`, { method: 'POST', body: JSON.stringify({ action: 'approve' }) }); load(); }}>Approve & apply</Btn><Btn size="sm" variant="danger" onClick={async () => { await api(`/api/admin/submissions/${s.id}`, { method: 'POST', body: JSON.stringify({ action: 'reject' }) }); load(); }}>Reject</Btn></div></div>)}
  </div>;
}

function Users() {
  const [rows, setRows] = useState<any[]>([]); const { v, f, setV } = useForm({ role: 'data_editor' }); const [res, setRes] = useState<any>(null);
  const load = () => api('/api/admin/users').then(setRows); useEffect(() => { load(); }, []);
  return <div className="grid gap-8 lg:grid-cols-2"><div><h1 className="text-xl font-semibold text-white">Users & roles</h1>
    <table className="mt-4 w-full text-[13px]"><tbody>{rows.map((u) => <tr key={u.id} className="border-t border-white/[0.05]"><td className="py-2">{u.email}</td><td><Select className="w-40" value={u.role} onChange={async (e) => { try { await api('/api/admin/users', { method: 'PUT', body: JSON.stringify({ id: u.id, role: e.target.value }) }); load(); } catch (err: any) { alert(err.message); } }}>{['super_admin', 'admin', 'data_editor', 'analyst', 'registered'].map((r) => <option key={r}>{r}</option>)}</Select></td><td className="text-ink-400">{u.disabled ? 'disabled' : 'active'}</td></tr>)}</tbody></table></div>
    <form className="space-y-3" onSubmit={async (e) => { e.preventDefault(); try { setRes({ action: 'created', ...(await api('/api/admin/users', { method: 'POST', body: JSON.stringify(v) })) }); setV({ role: 'data_editor' }); load(); } catch (err: any) { setRes({ error: err.message, issues: err.body?.issues }); } }}>
      <h2 className="font-semibold text-white">Create user</h2><Field label="Email"><Input type="email" required {...f('email')} /></Field><Field label="Name"><Input {...f('name')} /></Field><Field label="Temporary password (≥10)"><Input type="password" required {...f('password')} /></Field>
      <Field label="Role"><Select {...f('role')}>{['admin', 'data_editor', 'analyst', 'registered'].map((r) => <option key={r}>{r}</option>)}</Select></Field><Btn variant="primary">Create</Btn><Result r={res} /></form></div>;
}

function Audit() {
  const [rows, setRows] = useState<any[]>([]); useEffect(() => { api('/api/admin/audit').then(setRows); }, []);
  return <div><h1 className="text-xl font-semibold text-white">Audit log</h1><p className="mt-1 text-xs text-ink-400">Append-only at the database level.</p>
    <table className="mt-4 w-full text-xs"><tbody>{rows.map((a) => <tr key={a.id} className="border-t border-white/[0.05]"><td className="py-1.5 font-mono text-ink-400">{new Date(a.at).toLocaleString('en-IN')}</td><td>{a.email ?? 'anonymous'}</td><td className="text-cyan-200">{a.action}</td><td className="text-ink-300">{a.subject_type} {a.subject_id?.slice(0, 12)}</td><td className="max-w-md truncate text-ink-500">{JSON.stringify(a.detail)}</td><td className="text-ink-500">{a.ip}</td></tr>)}</tbody></table></div>;
}

function Coverage() {
  const [d, setD] = useState<any>(null); const [err, setErr] = useState('');
  useEffect(() => { api('/api/admin/coverage').then(setD).catch((e) => setErr(String(e?.message ?? e))); }, []);
  if (err) return <p className="text-sm text-rose-300">Could not load coverage: {err}</p>;
  if (!d) return <p className="text-sm text-ink-400">Loading…</p>;
  const t = d.totals; const n = Number(d.fields.n) || 1;
  const Box = ({ k, v, sub }: { k: string; v: any; sub?: string }) => <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3"><div className="text-2xs uppercase tracking-wider text-ink-400">{k}</div><div className="mt-1 font-mono text-xl text-white">{v ?? '—'}</div>{sub && <div className="text-2xs text-ink-500">{sub}</div>}</div>;
  return <div className="space-y-6" data-testid="coverage">
    <h1 className="text-xl font-semibold text-white">Data coverage</h1>
    <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
      <Box k="Genuine projects" v={t.genuine_projects} sub={`${t.published_projects} published`} />
      <Box k="Site-level location" v={t.site_geocoded} sub={`${t.address_geocoded} address · ${t.locality_only} area-only · ${t.ungeocoded} none`} />
      <Box k="With RERA no." v={t.with_rera} sub={`${t.officially_verified} officially verified`} />
      <Box k="With pricing" v={t.projects_with_price} /><Box k="With inventory" v={t.projects_with_inventory} />
      <Box k="Developers" v={t.developers} /><Box k="Land records" v={t.land_records} /><Box k="Market statistics" v={t.market_observations} sub={`${t.market_from ?? '—'} → ${t.market_to ?? '—'}`} />
      <Box k="TP schemes / polygons" v={`${t.tp_schemes} / ${t.boundary_polygons}`} /><Box k="Localities" v={t.localities} />
      <Box k="Pending review" v={t.pending_review} /><Box k="Conflicting fields" v={t.with_conflicts} /><Box k="Possible duplicates" v={t.possible_duplicate_groups} />
      <Box k="Last successful load" v={t.last_successful_run ? new Date(t.last_successful_run).toLocaleString('en-IN') : 'never'} /><Box k="Demo still visible" v={t.demo_visible} />
    </div>
    <div className="grid gap-6 lg:grid-cols-2">
      <div><h2 className="mb-2 font-semibold text-white">Field completeness (genuine projects)</h2>
        {Object.entries(d.fields).filter(([k]) => k !== 'n').map(([k, v]: any) => <div key={k} className="mb-1 flex items-center gap-2 text-xs"><span className="w-36 text-ink-300">{k.replace(/_/g, ' ')}</span><div className="h-2 flex-1 rounded bg-white/10"><div className="h-2 rounded bg-emerald-400" style={{ width: `${(v / n) * 100}%` }} /></div><span className="w-16 text-right font-mono">{Math.round((v / n) * 100)}%</span></div>)}</div>
      <div><h2 className="mb-2 font-semibold text-white">Locality coverage</h2>
        <div className="max-h-80 overflow-y-auto"><table className="w-full text-xs"><thead><tr className="text-left text-ink-500"><th>Locality</th><th>Projects</th><th>Site-located</th><th>RERA</th></tr></thead><tbody>
          {d.localities.map((l: any) => <tr key={l.name} className="border-t border-white/[0.05]"><td className="py-1">{l.name}</td><td className="font-mono">{l.projects}</td><td className="font-mono">{l.site_located}</td><td className="font-mono">{l.with_rera}</td></tr>)}</tbody></table></div></div>
      <div><h2 className="mb-2 font-semibold text-white">Source coverage</h2><table className="w-full text-xs"><tbody>{d.sources.map((s: any) => <tr key={s.code} className="border-t border-white/[0.05]"><td className="py-1">{s.name}</td><td className="text-right font-mono">{s.projects}</td></tr>)}</tbody></table>
        <h2 className="mb-2 mt-4 font-semibold text-white">Data freshness (retrieval month)</h2><table className="w-full text-xs"><tbody>{d.freshness.map((f: any) => <tr key={f.month} className="border-t border-white/[0.05]"><td className="py-1">{String(f.month).slice(0, 7)}</td><td className="text-right font-mono">{f.n}</td></tr>)}</tbody></table></div>
      <div><h2 className="mb-2 font-semibold text-white">Source integrations</h2><table className="w-full text-xs"><tbody>{d.integrations.map((s: any) => <tr key={s.code} className="border-t border-white/[0.05]"><td className="py-1">{s.name}</td><td className={s.status === 'working' ? 'text-emerald-300' : s.status === 'partial' ? 'text-amber-200' : 'text-red-300'}>{s.status}</td><td className="text-ink-400">{s.detail}</td></tr>)}</tbody></table>
        <h2 className="mb-2 mt-4 font-semibold text-white">Unavailable / manual sources</h2><ul className="space-y-1 text-xs text-ink-300">{d.unavailable.map((u: any) => <li key={u.name}><b className="text-ink-100">{u.name}</b> ({u.status}) — {u.terms_notes}</li>)}</ul></div>
    </div>
    <div><h2 className="mb-2 font-semibold text-white">Collection runs</h2><table className="w-full text-xs"><tbody>{d.runs.map((r: any) => <tr key={r.id} className="border-t border-white/[0.05]"><td className="py-1 font-mono">#{r.id}</td><td>{r.job}</td><td className={r.status === 'succeeded' ? 'text-emerald-300' : 'text-red-300'}>{r.status}</td><td>{new Date(r.started_at).toLocaleString('en-IN')}</td><td className="max-w-xl truncate text-ink-400">{r.error ?? JSON.stringify(r.stats)}</td></tr>)}</tbody></table></div>
  </div>;
}
