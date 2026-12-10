'use client';
import { useEffect, useState } from 'react';
import length from '@turf/length';
import area from '@turf/area';
import booleanPointInPolygon from '@turf/boolean-point-in-polygon';
import bbox from '@turf/bbox';
import { X, Download, Undo2, Check } from 'lucide-react';
import { useAtlas, useData } from '@/lib/store';
import { AREA_UNITS, num, inr } from '@/lib/shared/vocab';
import { api, download } from '@/lib/fetcher';
import { Glass, Btn, DemoBadge, SectionTitle } from './ui';

export default function ToolResult() {
  const r = useData((d) => d.drawResult);
  const { set, tool, select } = useAtlas();
  const [analysis, setAnalysis] = useState<any>(null);
  useEffect(() => { setAnalysis(null); }, [r?.coords.length]);
  if (!r) return null;
  const isLine = r.kind === 'line';
  const line = r.coords.length > 1 ? { type: 'Feature', geometry: { type: 'LineString', coordinates: r.coords }, properties: {} } as any : null;
  const poly = !isLine && r.coords.length > 2 ? { type: 'Feature', geometry: { type: 'Polygon', coordinates: [[...r.coords, r.coords[0]]] }, properties: { name: 'Drawn area' } } as any : null;
  const km = line ? length(line, { units: 'kilometers' }) : 0;
  const sqm = poly ? area(poly) : 0;
  const perimeter = poly ? length({ type: 'Feature', geometry: { type: 'LineString', coordinates: [...r.coords, r.coords[0]] }, properties: {} } as any, { units: 'kilometers' }) : 0;
  const close = () => { useData.getState().setD({ drawResult: null }); set({ tool: 'none' }); };
  const undo = () => useData.getState().setD({ drawResult: { ...r, coords: r.coords.slice(0, -1) } });
  const exp = async (format: 'geojson' | 'kml') => {
    const fc = { type: 'FeatureCollection', features: [poly ?? line].filter(Boolean).map((f: any) => ({ ...f, properties: { name: isLine ? 'Measured line' : 'Drawn area', length_km: km || undefined, area_sqm: sqm ? Math.round(sqm) : undefined, perimeter_km: perimeter || undefined, created: new Date().toISOString() } })) };
    if (format === 'geojson') return download('ahmedabad-atlas-drawing.geojson', JSON.stringify(fc, null, 2), 'application/geo+json');
    const res = await fetch('/api/export', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ format: 'kml', geojson: fc }) });
    download('ahmedabad-atlas-drawing.kml', await res.blob());
  };
  async function analyse() {
    if (!poly) return;
    const [w, s, e, n] = bbox(poly);
    const pad = 0.02;
    const [projects, land, infra] = await Promise.all([
      api(`/api/projects?bbox=${[w, s, e, n].join(',')}`), api(`/api/land?bbox=${[w - pad, s - pad, e + pad, n + pad].join(',')}`), api('/api/infrastructure?kinds=metro_station,railway_station,airport'),
    ]);
    const inside = (f: any) => booleanPointInPolygon(f.geometry.type === 'Point' ? f.geometry.coordinates : [f.properties.lon, f.properties.lat], poly);
    const nearDist = (f: any) => { const c = f.geometry.coordinates; const cx = (w + e) / 2, cy = (s + n) / 2; return Math.hypot((c[0] - cx) * 102, (c[1] - cy) * 111); };
    setAnalysis({
      projects: projects.features.filter(inside),
      land: land.features.map((f: any) => ({ ...f, inside: inside(f) })).filter((f: any) => f.properties.rate != null),
      stations: infra.features.filter((f: any) => f.geometry.type === 'Point').map((f: any) => ({ ...f.properties, km: nearDist(f) })).sort((a: any, b: any) => a.km - b.km).slice(0, 4),
    });
  }
  return (
    <Glass className="no-print absolute right-2 top-[64px] z-30 w-[300px] p-3 md:right-[60px]" >
      <div className="flex items-center justify-between">
        <div className="text-[13px] font-semibold text-white">{isLine ? 'Measure distance' : 'Measure & analyse area'}</div>
        <button onClick={close} className="text-ink-400 hover:text-white" aria-label="Close tool"><X size={15} /></button>
      </div>
      {!r.done && <p className="mt-1 text-2xs text-ink-400">Click the map to add points · double-click to finish{tool === 'none' ? '' : ''}</p>}
      <div className="mt-2 space-y-1 font-mono text-[12.5px]" data-testid="tool-result">
        {isLine ? <>
          <div className="flex justify-between"><span className="text-ink-400">Distance</span><span>{km >= 1 ? `${num(km, 3)} km` : `${num(km * 1000, 1)} m`}</span></div>
          <div className="flex justify-between"><span className="text-ink-400">Feet</span><span>{num(km * 3280.84, 0)} ft</span></div>
        </> : <>
          {(['sqm', 'sqft', 'sqyd', 'acre', 'hectare'] as const).map((u) => <div key={u} className="flex justify-between"><span className="text-ink-400">{AREA_UNITS[u].label}</span><span>{num(sqm * AREA_UNITS[u].perSqm, u === 'acre' || u === 'hectare' ? 3 : 0)}</span></div>)}
          <div className="flex justify-between"><span className="text-ink-400">Perimeter</span><span>{num(perimeter * 1000, 1)} m</span></div>
        </>}
        <div className="pt-1 text-2xs text-ink-500">Geodesic straight-line measurement (WGS84).</div>
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        <Btn size="sm" variant="outline" onClick={undo} disabled={!r.coords.length}><Undo2 size={12} />Undo</Btn>
        {!r.done && <Btn size="sm" variant="outline" onClick={() => { useData.getState().setD({ drawResult: { ...r, done: true } }); set({ tool: 'none' }); }}><Check size={12} />Finish</Btn>}
        <Btn size="sm" variant="outline" onClick={() => exp('geojson')} disabled={!line && !poly}><Download size={12} />GeoJSON</Btn>
        <Btn size="sm" variant="outline" onClick={() => exp('kml')} disabled={!line && !poly}><Download size={12} />KML</Btn>
        {poly && <Btn size="sm" variant="primary" onClick={analyse}>Analyse</Btn>}
      </div>
      {analysis && <div className="mt-2 max-h-[40vh] overflow-y-auto border-t border-white/[0.06] pt-2 text-[12px]">
        <SectionTitle>Projects inside ({analysis.projects.length})</SectionTitle>
        {analysis.projects.slice(0, 8).map((f: any) => <button key={f.id} onClick={() => select({ type: 'project', id: f.id })} className="flex w-full justify-between py-0.5 text-left hover:text-cyan-300"><span className="truncate">{f.properties.name}</span>{f.properties.is_demo && <DemoBadge />}</button>)}
        <SectionTitle>Nearby land asking rates</SectionTitle>
        {analysis.land.length === 0 && <div className="text-ink-500">No land listings with rates nearby.</div>}
        {analysis.land.slice(0, 6).map((f: any) => <div key={f.id} className="flex justify-between py-0.5"><span className="truncate">{f.properties.survey_no ?? 'Parcel'} {f.inside && '· inside'}</span><span className="flex items-center gap-1 font-mono">{inr(f.properties.rate, { compact: false })}/{f.properties.rate_unit?.replace('per_', '')}{f.properties.is_demo && <DemoBadge />}</span></div>)}
        <SectionTitle>Nearest stations (approx., straight-line)</SectionTitle>
        {analysis.stations.map((s: any) => <div key={s.id} className="flex justify-between py-0.5"><span className="truncate">{s.name}</span><span className="font-mono text-ink-300">{num(s.km, 1)} km</span></div>)}
      </div>}
    </Glass>
  );
}
