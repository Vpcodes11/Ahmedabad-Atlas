'use client';
import { useMemo, useState } from 'react';
import { Pentagon, Download } from 'lucide-react';
import { useAtlas, useData } from '@/lib/store';
import { AREA_UNITS, convertArea, convertRate, inr, num, type AreaUnit } from '@/lib/shared/vocab';
import { SectionTitle, Btn, Callout, DemoBadge, Input, Select, VerBadge, cx } from '../ui';
import { UserOverlayUpload } from './LayersPanel';

export function AreaConverter() {
  const [v, setV] = useState('1000'); const [u, setU] = useState<AreaUnit>('sqyd');
  const [rate, setRate] = useState(''); const [ru, setRu] = useState<AreaUnit>('sqyd');
  const n = Number(v) || 0; const r = Number(rate) || 0;
  return <div className="space-y-2 text-[12px]">
    <div className="flex gap-2"><Input type="number" value={v} onChange={(e) => setV(e.target.value)} aria-label="Area value" /><Select value={u} onChange={(e) => setU(e.target.value as AreaUnit)} className="w-36">{Object.entries(AREA_UNITS).map(([k, x]) => <option key={k} value={k}>{x.label.split(' (')[0]}</option>)}</Select></div>
    <div className="grid grid-cols-2 gap-x-3 font-mono" data-testid="area-conversions">{(Object.keys(AREA_UNITS) as AreaUnit[]).filter((k) => k !== u).map((k) => <div key={k} className="flex justify-between border-b border-white/[0.04] py-0.5"><span className="font-sans text-ink-400">{AREA_UNITS[k].label.split(' (')[0]}</span><span>{num(convertArea(n, u, k), k === 'acre' || k === 'hectare' || k === 'vigha' ? 4 : 2)}</span></div>)}</div>
    <div className="flex gap-2 pt-1"><Input type="number" placeholder="Rate ₹" value={rate} onChange={(e) => setRate(e.target.value)} aria-label="Rate" /><Select value={ru} onChange={(e) => setRu(e.target.value as AreaUnit)} className="w-36">{Object.entries(AREA_UNITS).map(([k, x]) => <option key={k} value={k}>per {x.label.split(' (')[0]}</option>)}</Select></div>
    {r > 0 && <div className="grid grid-cols-2 gap-x-3 font-mono">{(Object.keys(AREA_UNITS) as AreaUnit[]).filter((k) => k !== ru).map((k) => <div key={k} className="flex justify-between border-b border-white/[0.04] py-0.5"><span className="font-sans text-ink-400">/{AREA_UNITS[k].label.split(' (')[0]}</span><span>{inr(convertRate(r, ru, k), { compact: false })}</span></div>)}
      <div className="col-span-2 flex justify-between pt-1"><span className="font-sans text-ink-400">Total for {num(n)} {AREA_UNITS[u].label.split(' (')[0]}</span><span className="text-emerald-300">{inr(convertRate(r, ru, u) * n)}</span></div></div>}
    <p className="text-2xs text-ink-500">Vigha size varies by region in Gujarat; 17,424 sq ft is used here — confirm locally.</p>
  </div>;
}

export function LandPanel() {
  const land = useData((d) => d.land);
  const { select, set, selection, tool, addCompare } = useAtlas();
  const [use, setUse] = useState(''); const [minA, setMinA] = useState(''); const [unit, setUnit] = useState<AreaUnit>('sqyd');
  const list = useMemo(() => land.features.filter((f: any) => (!use || f.properties.land_use === use) && (!minA || convertArea(f.properties.area_sqm, 'sqm', unit) >= Number(minA))), [land, use, minA, unit]);
  return (
    <div className="space-y-2 pb-4" data-testid="land-panel">
      <Callout tone="warn">Ownership, title, zoning, NA status and permissible FSI are shown as <b>unverified</b> unless backed by current authoritative documents. Always verify 7/12 & 8A extracts and TP/DP records before any transaction.</Callout>
      <SectionTitle>Tools</SectionTitle>
      <div className="flex flex-wrap gap-1.5">
        <Btn size="sm" variant={tool === 'draw-parcel' ? 'primary' : 'outline'} onClick={() => set({ tool: tool === 'draw-parcel' ? 'none' : 'draw-parcel' })}><Pentagon size={12} />Draw & analyse polygon</Btn>
        <Btn size="sm" variant="ghost" onClick={() => (window.location.href = '/api/export?type=land&format=csv')}><Download size={12} />CSV</Btn>
        <Btn size="sm" variant="ghost" onClick={() => (window.location.href = '/api/export?type=land&format=geojson')}>GeoJSON</Btn>
        <Btn size="sm" variant="ghost" onClick={() => (window.location.href = '/api/export?type=land&format=kml')}>KML</Btn>
      </div>
      <SectionTitle>Listings ({list.length})</SectionTitle>
      <div className="grid grid-cols-3 gap-2">
        <Select value={use} onChange={(e) => setUse(e.target.value)} aria-label="Land use"><option value="">Any use</option>{['residential', 'commercial', 'industrial', 'agricultural', 'mixed', 'institutional'].map((u) => <option key={u} value={u}>{u}</option>)}</Select>
        <Input type="number" placeholder="Min area" value={minA} onChange={(e) => setMinA(e.target.value)} />
        <Select value={unit} onChange={(e) => setUnit(e.target.value as AreaUnit)} aria-label="Area unit">{(['sqyd', 'sqft', 'sqm', 'acre', 'hectare'] as AreaUnit[]).map((k) => <option key={k} value={k}>{AREA_UNITS[k].label}</option>)}</Select>
      </div>
      <div className="-mx-1 space-y-1">
        {list.map((f: any) => { const p = f.properties; return (
          <div key={p.id} className={cx('rounded-lg border px-2.5 py-2', selection?.id === p.id ? 'border-yellow-400/40 bg-yellow-400/[0.05]' : 'border-transparent hover:bg-white/[0.03]')}>
            <button className="w-full text-left" onClick={() => select({ type: 'land', id: p.id })}>
              <div className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-yellow-400" /><span className="truncate text-[13px] font-medium text-white">Survey {p.survey_no ?? '—'}{p.final_plot_no ? ` · FP ${p.final_plot_no}` : ''}</span>{p.is_demo && <DemoBadge />}</div>
              <div className="mt-0.5 flex justify-between text-2xs text-ink-400"><span className="capitalize">{p.locality} · {p.land_use}</span><span className="font-mono">{num(convertArea(p.area_sqm, 'sqm', unit), unit === 'acre' || unit === 'hectare' ? 3 : 0)} {AREA_UNITS[unit].label}</span></div>
              <div className="mt-0.5 flex justify-between text-2xs"><span className="font-mono text-yellow-200">{p.rate ? `${inr(p.rate, { compact: false })}/${p.rate_unit?.replace('per_', '')}` : 'Rate unavailable'}</span><span className="flex items-center gap-1.5 text-ink-400">{p.listing_status ?? 'no listing'}<VerBadge v={p.verification} compact /></span></div>
            </button>
            <button className="mt-1 text-2xs text-ink-400 hover:text-white" onClick={() => addCompare({ type: 'land', id: p.id, name: `Survey ${p.survey_no ?? ''}` })}>Add to compare</button>
          </div>); })}
      </div>
      <SectionTitle>Area & rate converter</SectionTitle>
      <AreaConverter />
      <SectionTitle>Overlay your cadastral map</SectionTitle>
      <UserOverlayUpload />
    </div>
  );
}
