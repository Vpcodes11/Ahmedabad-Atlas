'use client';
import { GitCompare, Download } from 'lucide-react';
import { useAtlas } from '@/lib/store';
import { AREA_UNITS, convertRate, inr, num, JURISDICTION_LABEL, type AreaUnit } from '@/lib/shared/vocab';
import { download } from '@/lib/fetcher';
import { Btn, DemoBadge, VerBadge, KV, Stat, SectionTitle, Callout } from '../ui';
import { SaveButton, ShareButton, Nearby, Provenance } from './shared';

export default function LandDetail({ d }: { d: any }) {
  const p = d.parcel; const l = d.listings[0];
  const { addCompare, select } = useAtlas();
  const sqm = Number(p.area_sqm) || 0;
  const rateUnit = (l?.rate_unit?.replace('per_', '') ?? 'sqyd') as AreaUnit;
  const exportGeo = async (fmt: 'geojson' | 'kml') => {
    const fc = { type: 'FeatureCollection', features: [{ type: 'Feature', geometry: p.geometry ?? { type: 'Point', coordinates: [p.lon, p.lat] }, properties: { name: `Survey ${p.survey_no ?? ''}`, survey_no: p.survey_no, tp_scheme: p.tp_scheme, final_plot_no: p.final_plot_no, area_sqm: Math.round(sqm), is_demo: p.is_demo, verification: p.verification } }] };
    if (fmt === 'geojson') return download(`parcel-${p.survey_no ?? p.id}.geojson`, JSON.stringify(fc, null, 2));
    const r = await fetch('/api/export', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ format: 'kml', geojson: fc }) });
    download(`parcel-${p.survey_no ?? p.id}.kml`, await r.blob());
  };
  return (
    <div className="px-4 pb-6 pt-3">
      <h2 className="text-[19px] font-semibold text-white" data-testid="detail-title">Survey {p.survey_no ?? '—'}{p.final_plot_no ? ` · FP ${p.final_plot_no}` : ''}</h2>
      <div className="text-[12.5px] text-ink-300">{p.village ?? '—'} · {p.locality ?? '—'} · <span className="text-ink-400">{JURISDICTION_LABEL[p.jurisdiction] ?? 'Jurisdiction unverified'}</span></div>
      <div className="mt-2 flex flex-wrap gap-1.5">{p.is_demo && <DemoBadge />}<VerBadge v={p.verification} /></div>
      {p.is_demo && <div className="mt-2"><Callout tone="demo">Synthetic demo parcel. Identifiers, boundary, rate and seller are fabricated.</Callout></div>}
      <div className="mt-3 flex flex-wrap gap-1.5">
        <Btn size="sm" variant="outline" onClick={() => addCompare({ type: 'land', id: p.id, name: `Survey ${p.survey_no ?? ''}` })}><GitCompare size={12} />Compare</Btn>
        <SaveButton type="land_parcel" id={p.id} /><ShareButton param={`land:${p.id}`} />
        <Btn size="sm" variant="ghost" onClick={() => exportGeo('geojson')}><Download size={12} />GeoJSON</Btn><Btn size="sm" variant="ghost" onClick={() => exportGeo('kml')}>KML</Btn>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-1.5">
        <Stat label="Area" value={num(sqm * 1.19599)} sub="sq yd" />
        <Stat label="Asking" value={l?.asking_price ? inr(l.asking_price) : null} sub={l?.status ?? 'no listing'} accent="#fde047" />
        <Stat label="Rate" value={l?.rate ? inr(l.rate, { compact: false }) : null} sub={l ? `per ${rateUnit}` : undefined} accent="#fde047" />
      </div>
      <SectionTitle>Area in all units</SectionTitle>
      {(Object.keys(AREA_UNITS) as AreaUnit[]).map((u) => <KV key={u} k={AREA_UNITS[u].label.split(' (')[0]} v={num(sqm * AREA_UNITS[u].perSqm, ['acre', 'hectare', 'vigha'].includes(u) ? 4 : 0)} mono />)}
      <KV k="Perimeter" v={p.perimeter_m && `${num(p.perimeter_m)} m`} mono />
      <KV k="Boundary type" v={p.boundary_kind} />
      {l?.rate && <><SectionTitle>Rate conversions</SectionTitle>
        {(['sqft', 'sqyd', 'sqm', 'acre'] as AreaUnit[]).map((u) => <KV key={u} k={`per ${AREA_UNITS[u].label}`} v={inr(convertRate(Number(l.rate), rateUnit, u), { compact: u === 'acre' })} mono />)}</>}
      <SectionTitle>Identifiers</SectionTitle>
      <KV k="Survey no." v={p.survey_no} mono /><KV k="Block no." v={p.block_no} mono /><KV k="TP scheme" v={p.tp_scheme} mono />
      <KV k="Original plot" v={p.original_plot_no} mono /><KV k="Final plot" v={p.final_plot_no} mono />
      <SectionTitle>Planning & legal (unverified unless sourced)</SectionTitle>
      <KV k="Land use" v={p.land_use} /><KV k="Zoning" v={p.zoning} /><KV k="NA status" v={p.na_status} /><KV k="FSI" v={p.fsi} mono />
      <KV k="Development regulations" v={p.dev_regulations} /><KV k="Ownership type" v={p.ownership_type} />
      <KV k="Road frontage" v={p.road_frontage_m && `${num(p.road_frontage_m)} m`} mono /><KV k="Road width" v={p.road_width_m && `${num(p.road_width_m)} m`} mono />
      <KV k="Corner plot" v={p.corner_plot == null ? null : p.corner_plot ? 'Yes' : 'No'} />
      <Callout tone="warn">Title, ownership, zoning, NA status and FSI must be verified from certified 7/12, 8A, TP/DP records and a legal opinion. This platform does not verify title.</Callout>
      <SectionTitle>Listing contact (business)</SectionTitle>
      <KV k="Listed by" v={l?.contact_business_name} /><KV k="Phone" v={l?.contact_phone} /><KV k="Email" v={l?.contact_email} /><KV k="Listed on" v={l?.listed_on?.slice(0, 10)} mono />
      <SectionTitle>Nearby land rates (≤10 km)</SectionTitle>
      {d.nearbyRates.length === 0 && <p className="text-[12px] text-ink-400">No other listings nearby.</p>}
      {d.nearbyRates.map((r: any) => <button key={r.id} onClick={() => select({ type: 'land', id: r.id })} className="flex w-full justify-between border-b border-white/[0.04] py-1 text-left text-[12px] hover:text-cyan-200"><span className="capitalize">{r.land_use} · {(r.meters / 1000).toFixed(1)} km {r.is_demo && <DemoBadge />}</span><span className="font-mono">{inr(r.rate, { compact: false })}/{r.rate_unit?.replace('per_', '')}</span></button>)}
      <SectionTitle>Surrounding developments (≤3 km)</SectionTitle>
      {d.nearbyProjects.map((r: any) => <button key={r.id} onClick={() => select({ type: 'project', id: r.id })} className="flex w-full justify-between border-b border-white/[0.04] py-1 text-left text-[12px] hover:text-cyan-200"><span className="truncate">{r.name}</span><span className="font-mono text-ink-400">{(r.meters / 1000).toFixed(1)} km</span></button>)}
      <Nearby n={d.nearby} />
      <SectionTitle>Documents</SectionTitle>
      {d.documents.length === 0 ? <p className="text-[12px] text-ink-400">No source documents uploaded.</p> : d.documents.map((x: any) => <a key={x.id} className="block text-[12px] text-cyan-300" href={x.url}>{x.title}</a>)}
      <SectionTitle>Provenance</SectionTitle>
      <Provenance rows={[{ label: 'Parcel record', org: p.source_org, url: p.source_url, date: p.retrieved_on ?? p.updated_at }, ...(l ? [{ label: 'Listing', org: p.source_org, url: l.source_url, date: l.listed_on }] : [])]} />
    </div>
  );
}
