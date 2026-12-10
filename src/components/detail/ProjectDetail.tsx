'use client';
import { GitCompare, Layers3, Target, ExternalLink, FileText } from 'lucide-react';
import { useAtlas } from '@/lib/store';
import { STATUS_STYLE, CATEGORY_STYLE, AREA_BASIS, inr, num, fmtDate, projectColor } from '@/lib/shared/vocab';
import { Btn, Chip, DemoBadge, VerBadge, KV, Stat, SectionTitle, Callout, Unavailable, cx } from '../ui';
import { SaveButton, ShareButton, PriceChart, InventoryChart, Nearby, Provenance } from './shared';

const INV_LABEL: Record<string, string> = { advertised_availability: 'Advertised availability', developer_reported_bookings: 'Developer-reported bookings', registered_sales: 'Registered sale transactions' };

export default function ProjectDetail({ d }: { d: any }) {
  const p = d.project;
  const { addCompare, compare, floorMode, set, radiusRings, select, is3D } = useAtlas();
  const st = STATUS_STYLE[p.status] ?? STATUS_STYLE.unknown;
  const color = projectColor(p.category, p.status, p.status_verified);
  const latestAsk = [...d.prices].reverse().find((x: any) => x.price_kind === 'asking');
  const rental = [...d.prices].reverse().find((x: any) => x.price_kind === 'rental');
  const inv = d.inventory.at(-1);
  const pctSold = inv && inv.total_units ? Math.round(((inv.booked_units ?? inv.sold_units ?? 0) / inv.total_units) * 100) : null;
  const yearsObs = d.inventory.length >= 2 ? (new Date(d.inventory.at(-1).observed_on).getTime() - new Date(d.inventory[0].observed_on).getTime()) / 3.156e10 : 0;
  const absorption = d.inventory.length >= 2 && yearsObs > 0 ? ((d.inventory.at(-1).booked_units ?? 0) - (d.inventory[0].booked_units ?? 0)) / (yearsObs * 12) : null;
  const bases = [...new Set(d.prices.filter((x: any) => x.price_kind === 'asking').map((x: any) => x.area_basis))];
  const grossYield = rental && latestAsk?.amount_min ? (((Number(rental.amount_min) + Number(rental.amount_max)) / 2) * 12) / ((Number(latestAsk.amount_min) + Number(latestAsk.amount_max)) / 2) * 100 : null;

  return (
    <div className="px-4 pb-6 pt-3">
      <div className="flex items-start gap-2">
        <span className="mt-1.5 h-3 w-3 shrink-0 rounded-full" style={p.is_demo ? { border: `2.5px solid ${color}` } : { background: color }} />
        <div className="min-w-0">
          <h2 className="text-[19px] font-semibold leading-tight text-white" data-testid="detail-title">{p.name}</h2>
          <div className="mt-0.5 text-[12.5px] text-ink-300">{p.developer_name ? <button className="hover:text-cyan-300" onClick={() => select({ type: 'developer', id: p.developer_slug })}>{p.developer_name}</button> : <Unavailable>Developer unavailable</Unavailable>} · {p.locality_name ? <button className="hover:text-cyan-300" onClick={() => select({ type: 'locality', id: p.locality_slug })}>{p.locality_name}</button> : '—'}</div>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        <Chip color={st.color}>{st.label}{(p.status === 'delayed' || p.status === 'stalled') && !p.status_verified ? ' (unverified)' : ''}</Chip>
        <Chip>{CATEGORY_STYLE[p.category]?.label}</Chip>
        {p.is_demo && <DemoBadge />}<VerBadge v={p.verification} />
      </div>
      {p.is_demo && <div className="mt-2"><Callout tone="demo">This is a <b>synthetic demo record</b>. Its name, RERA number, prices, inventory and towers are fabricated for interface testing and do not describe any real development.</Callout></div>}

      {!p.is_demo && <LocationNote p={p} />}

      <div className="mt-3 flex flex-wrap gap-1.5">
        <Btn size="sm" variant="outline" onClick={() => addCompare({ type: 'project', id: p.id, name: p.name })}><GitCompare size={12} />{compare.some((c) => c.id === p.id) ? 'Comparing' : 'Compare'}</Btn>
        <SaveButton type="project" id={p.id} /><ShareButton param={`project:${p.id}`} />
        {d.towers.length > 0 && <Btn size="sm" variant={floorMode ? 'primary' : 'outline'} onClick={() => set({ floorMode: !floorMode, is3D: true })}><Layers3 size={12} />Floors</Btn>}
        <Btn size="sm" variant={radiusRings ? 'primary' : 'outline'} onClick={() => set({ radiusRings: !radiusRings })}><Target size={12} />Radius</Btn>
        <a href={`/projects/${p.slug}`} className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs text-ink-300 hover:bg-white/[0.06] hover:text-white"><ExternalLink size={12} />Page</a>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-1.5">
        <Stat label={latestAsk?.rate ? 'Asking rate' : 'Asking price'} value={latestAsk?.rate ? inr(latestAsk.rate, { compact: false }) : latestAsk?.amount_min ? inr(latestAsk.amount_min) : null} sub={latestAsk ? (latestAsk.rate ? `/sq ft · ${AREA_BASIS[latestAsk.area_basis]}` : 'starting price') : 'not published'} accent="#67e8f9" />
        <Stat label="Units" value={p.total_units != null ? num(p.total_units) : null} sub={inv ? `${num(inv.available_units)} available` : 'inventory n/a'} />
        <Stat label="Sold / booked" value={pctSold != null ? `${pctSold}%` : null} sub={inv ? INV_LABEL[inv.inventory_kind] : undefined} accent="#6ee7b7" />
      </div>

      {floorMode && <div className="mt-2"><Callout>Floor mode: transparent slabs at an assumed 3.2 m floor height. Click a slab to select a floor.{d.floor ? <> Selected <b>{d.floor.tower} · floor {d.floor.level}</b> — unit-level inventory is unavailable for this floor.</> : null}{!is3D && ' Switch to 3D to see floors.'}</Callout></div>}

      <SectionTitle>Pricing</SectionTitle>
      {latestAsk && isStale(latestAsk.observed_on) && <div className="mb-2"><Callout tone="warn">Price observed {fmtDate(latestAsk.observed_on)} — potentially outdated. Check the source for current pricing.</Callout></div>}
      {latestAsk ? <>
        <KV k="Observed on / source" v={<>{fmtDate(latestAsk.observed_on)} · {latestAsk.source_url ? <a href={latestAsk.source_url} target="_blank" rel="noreferrer" className="text-cyan-300 hover:underline">{latestAsk.source_name ?? latestAsk.source_org ?? 'source'}</a> : latestAsk.source_org}</>} />
        {latestAsk.original_text && <KV k="As published" v={latestAsk.original_text} />}
        <KV k="Advertised unit price range" v={latestAsk.amount_min ? `${inr(latestAsk.amount_min)} – ${inr(latestAsk.amount_max)}` : null} mono />
        <KV k="Asking rate" v={latestAsk.rate ? `${inr(latestAsk.rate, { compact: false })}/sq ft · ${inr(latestAsk.rate * 9, { compact: false })}/sq yd` : null} mono />
        <KV k="Area basis" v={AREA_BASIS[latestAsk.area_basis]} />
        <KV k="Launch-period rate" v={d.prices.find((x: any) => x.price_kind === 'asking')?.rate ? `${inr(d.prices.find((x: any) => x.price_kind === 'asking').rate, { compact: false })}/sq ft (${String(d.prices.find((x: any) => x.price_kind === 'asking').observed_on).slice(0, 4)})` : null} mono />
        <KV k="Registered transaction price" v={d.transactions.length ? `${d.transactions.length} records` : null} hint="Registry data not available" />
        <KV k="Rental range" v={rental ? `${inr(rental.amount_min)} – ${inr(rental.amount_max)} /month` : null} mono />
        <KV k="Indicative gross yield" v={grossYield ? `${grossYield.toFixed(2)}%` : null} mono hint="Mid-point rent ÷ mid-point unit asking price; unit sizes are not matched" />
        <KV k="Maintenance & other charges" v={null} />
        {bases.length > 1 && <Callout tone="warn">Asking rates for this project are recorded on more than one area basis; they are charted separately and not averaged together.</Callout>}
        <PriceChart prices={d.prices} />
      </> : <p className="text-[12.5px] text-ink-400">No price observations recorded.</p>}

      <SectionTitle>Inventory & sales</SectionTitle>
      {inv ? <>
        <KV k="Total / booked / available" v={`${num(inv.total_units)} / ${num(inv.booked_units ?? inv.sold_units)} / ${num(inv.available_units)}`} mono />
        <KV k="Reserved" v={inv.reserved_units != null ? num(inv.reserved_units) : null} mono />
        <KV k="Absorption (avg. over observations)" v={absorption != null ? `${absorption.toFixed(1)} units / month` : null} mono />
        <KV k="Observation type" v={INV_LABEL[inv.inventory_kind]} />
        <KV k="Last update" v={`${fmtDate(inv.observed_on)} · ${inv.source_org ?? 'source n/a'}`} />
        <InventoryChart inv={d.inventory} />
        <p className="text-2xs text-ink-500">Advertised availability, developer-reported bookings and registered sales are stored separately and never presented as one another.</p>
      </> : <p className="text-[12.5px] text-ink-400">No inventory observations recorded.</p>}

      <SectionTitle>Project identity</SectionTitle>
      <KV k="RERA registration" v={p.rera_number} mono /><KV k="RERA status" v={p.rera_status} />
      <KV k="Address" v={p.address} /><KV k="Coordinates" v={`${Number(p.lat).toFixed(5)}, ${Number(p.lon).toFixed(5)}`} mono />
      <KV k="Launch date" v={p.launch_date && fmtDate(p.launch_date)} /><KV k="Expected completion" v={p.expected_completion && fmtDate(p.expected_completion)} />
      <KV k="Actual completion" v={p.actual_completion && fmtDate(p.actual_completion)} /><KV k="Possession" v={p.possession_date && fmtDate(p.possession_date)} />
      <KV k="Website" v={p.website && <a className="text-cyan-300 hover:underline" href={p.website} target="_blank" rel="noreferrer">{p.website.replace(/^https?:\/\//, '')}</a>} />

      <SectionTitle>Development</SectionTitle>
      <KV k="Land area" v={p.land_area_sqm && `${num(p.land_area_sqm)} m² · ${num(p.land_area_sqm * 1.19599)} sq yd`} mono />
      <KV k="Mapped footprint" v={p.footprint_sqm && `${num(p.footprint_sqm)} m²`} mono />
      <KV k="Towers / max floors" v={p.towers_count != null ? `${p.towers_count} / ${p.floors_max ?? '—'}` : null} mono />
      <KV k="Residential / commercial units" v={p.total_units != null ? `${num(p.residential_units)} / ${num(p.commercial_units)}` : null} mono />
      <KV k="Configurations" v={p.configurations?.join(', ')} /><KV k="Amenities" v={p.amenities?.join(', ')} />
      <KV k="Parking" v={p.parking} /><KV k="Architect" v={p.architect} /><KV k="Contractor" v={p.contractor} />
      {d.towers.length > 0 && <div className="mt-2 space-y-1">{d.towers.map((t: any) => <div key={t.id} className="flex justify-between rounded bg-white/[0.03] px-2 py-1 text-[12px]"><span>{t.name}</span><span className="font-mono text-ink-300">{t.floors ?? '—'} fl · {t.height_m ? `${Math.round(t.height_m)} m` : '—'} <span className={cx('ml-1 text-2xs', t.height_kind === 'estimated' ? 'text-orange-300' : 'text-emerald-300')}>{t.height_kind}</span></span></div>)}
        <p className="text-2xs text-ink-500">3D towers are schematic massing at estimated heights, not architectural models.</p></div>}

      <SectionTitle>Status history</SectionTitle>
      <ol className="space-y-1 border-l border-white/10 pl-3">{d.statusHistory.map((h: any) => <li key={h.id} className="relative text-[12px]"><span className="absolute -left-[15.5px] top-1.5 h-2 w-2 rounded-full" style={{ background: (STATUS_STYLE[h.status] ?? STATUS_STYLE.unknown).color }} />
        <span className="font-mono text-ink-400">{String(h.observed_on).slice(0, 10)}</span> <span className="capitalize text-ink-100">{h.status.replace('_', ' ')}</span> <span className="text-2xs text-ink-500">{h.note}</span></li>)}</ol>

      <SectionTitle>Contact (published business details only)</SectionTitle>
      <KV k="Sales office" v={p.sales_office_address} /><KV k="Phone" v={p.phone ?? p.developer_phone} /><KV k="Email" v={p.email ?? p.developer_email} /><KV k="WhatsApp" v={p.whatsapp} />
      <a className="mt-1 inline-flex items-center gap-1 text-[12px] text-cyan-300 hover:underline" href={`https://www.openstreetmap.org/directions?to=${p.lat}%2C${p.lon}`} target="_blank" rel="noreferrer">Directions to site (OSM) ↗</a>

      <Nearby n={d.nearby} />

      <SectionTitle>Nearby projects (≤5 km)</SectionTitle>
      {d.competitors.length === 0 && <p className="text-[12px] text-ink-400">None mapped.</p>}
      {d.competitors.map((c: any) => <button key={c.id} onClick={() => select({ type: 'project', id: c.id })} className="flex w-full items-center justify-between gap-2 border-b border-white/[0.04] py-1.5 text-left text-[12px] hover:text-cyan-200">
        <span className="flex min-w-0 items-center gap-1.5"><span className="h-2 w-2 shrink-0 rounded-full" style={{ background: c.color }} /><span className="truncate">{c.name}</span>{c.is_demo && <DemoBadge />}</span>
        <span className="shrink-0 font-mono text-ink-400">{c.asking_rate ? `${inr(c.asking_rate, { compact: false })}${c.asking_basis === 'super_builtup' ? ' SBA' : c.asking_basis === 'carpet' ? ' carpet' : ''} · ` : ''}{c.geo === 'locality' ? '≈' : ''}{(c.meters / 1000).toFixed(1)} km</span></button>)}

      <SectionTitle>Documents & media</SectionTitle>
      {d.documents.length === 0 ? <p className="text-[12px] text-ink-400">No brochures, plans or photographs uploaded.</p>
        : d.documents.map((doc: any) => <a key={doc.id} href={doc.url} target="_blank" rel="noreferrer" className="flex items-center gap-2 py-1 text-[12px] text-cyan-300 hover:underline"><FileText size={12} />{doc.title} <span className="text-2xs text-ink-500">{doc.kind}</span></a>)}

      <SectionTitle>Sources & provenance</SectionTitle>
      {p.is_demo ? <Provenance rows={[{ label: 'Project record', org: p.source_org, date: p.updated_at }]} /> : <FieldSources p={p} />}
      {p.description && !p.is_demo && <p className="mt-2 text-2xs leading-relaxed text-ink-400">{p.description}</p>}
      {p.rera_number && !p.is_demo && <a href="https://gujrera.gujarat.gov.in" target="_blank" rel="noreferrer" className="mt-2 inline-block text-[12px] text-cyan-300 hover:underline">Verify registration on GujRERA ↗</a>}
    </div>
  );
}

const isStale = (d?: string | null) => !!d && Date.now() - new Date(d).getTime() > 180 * 864e5;
const GEO_LABEL: Record<string, [string, string]> = {
  exact_building: ['Exact building', 'Matched to a named building in OpenStreetMap.'],
  project_site: ['Project site', 'Position from a developer-published map pin, a Plus Code in the published address, or a named site in OpenStreetMap.'],
  approximate_address: ['Approximate address', 'Address matched to a nearby street/feature; the site may be a few hundred metres away.'],
  locality: ['Area-level only', 'The exact site is not yet known. The marker sits at the locality reference point and does not show the project’s real position.'],
  unverified: ['Unverified', 'No reliable location.'],
};
function LocationNote({ p }: { p: any }) {
  const [label, text] = GEO_LABEL[p.geocode_accuracy] ?? GEO_LABEL.unverified;
  const weak = ['locality', 'unverified'].includes(p.geocode_accuracy);
  return <div className="mt-2"><Callout tone={weak ? 'warn' : 'info'}><b>Location: {label}.</b> {text}{p.geocode_note && !weak ? <span className="block break-all text-[10.5px] opacity-75">{String(p.geocode_note).slice(0, 160)}</span> : null}</Callout></div>;
}
const FIELD_LABEL: Record<string, string> = { name: 'Name', developer: 'Developer', rera_number: 'RERA number', status: 'Status', address: 'Address', locality: 'Locality', category: 'Type', configurations: 'Configurations', total_units: 'Units', towers: 'Towers', floors: 'Floors', possession_date: 'Possession', expected_completion: 'Completion', launch_date: 'Launch', price_min_inr: 'Price', price_per_sqft: 'Rate / sq ft', amenities: 'Amenities', coords: 'Map location', website: 'Website', phone: 'Phone' };
function FieldSources({ p }: { p: any }) {
  const fs = p.field_sources ?? {};
  const all: any[] = fs.all_sources ?? [];
  const fields = Object.entries(fs).filter(([k]) => k !== 'all_sources' && FIELD_LABEL[k]) as [string, any][];
  return <div className="space-y-2 text-[11.5px]">
    {fields.length > 0 && <table className="w-full"><tbody>{fields.map(([k, v]) => <tr key={k} className="border-b border-white/[0.04]"><td className="py-1 text-ink-400">{FIELD_LABEL[k]}</td>
      <td className="py-1 text-right"><a href={v.url} target="_blank" rel="noreferrer" className="text-cyan-300 hover:underline">{v.name ?? 'source'}</a> <span className="text-ink-500">· {v.type} · {v.retrieved}</span></td></tr>)}</tbody></table>}
    {p.conflicts?.length > 0 && <Callout tone="warn"><b>Sources disagree on {p.conflicts.length} field(s):</b>{p.conflicts.map((c: any, i: number) => <span key={i} className="block">{FIELD_LABEL[c.field] ?? c.field}: shown “{fmtVal(c.chosen)}”; also reported {c.others.map((o: any) => `“${fmtVal(o.value)}” (${o.type})`).join(', ')}.</span>)}</Callout>}
    {all.length > 0 && <div><div className="mb-1 text-2xs uppercase tracking-wider text-ink-500">All sources ({all.length})</div>{all.map((s, i) => <a key={i} href={s.url} target="_blank" rel="noreferrer" className="block truncate text-cyan-300 hover:underline">{s.name} <span className="text-ink-500">({s.type}, {s.retrieved})</span></a>)}</div>}
    <p className="text-2xs text-ink-500">Record class: {p.verification?.replace(/_/g, ' ')} · confidence {p.confidence}. Values are as published by the cited sources and may change; verify before relying on them.</p>
  </div>;
}
const fmtVal = (v: any) => (v?.date ? v.original ?? v.date : Array.isArray(v) ? v.join(', ') : typeof v === 'object' && v ? JSON.stringify(v) : String(v));
