'use client';
import { useRef, useState } from 'react';
import { Upload, Trash2 } from 'lucide-react';
import { useAtlas, LAYER_DEFS, type LayerKey } from '@/lib/store';
import { Toggle, SectionTitle, Btn, Callout } from '../ui';

const META: Partial<Record<LayerKey, { sub: string; color?: string; disabled?: boolean }>> = {
  projects: { sub: 'Platform database · clustered, viewport-loaded', color: '#22c55e' },
  land: { sub: 'Platform database · polygons where boundaries exist', color: '#facc15' },
  buildings: { sub: '© OpenStreetMap via OpenFreeMap · heights estimated unless tagged', color: '#3a6d8f' },
  localities: { sub: 'Nominatim / OSM (ODbL) · retrieved 2026-12-10', color: '#e2e8f0' },
  wards: { sub: 'DataMeet (CC BY-SA 2.5 IN) · digitised from AMC map · vintage unknown', color: '#5eead4' },
  amcLimit: { sub: 'Derived union of ward polygons · approximate', color: '#e2e8f0' },
  metro: { sub: 'OSM · operational status not independently verified', color: '#22d3ee' },
  rail: { sub: 'OSM railway=rail + stations', color: '#cbd5e1' },
  highways: { sub: 'OSM motorway/trunk incl. SP Ring Road, SG Highway', color: '#f59e0b' },
  flyovers: { sub: 'OSM bridge segments on major roads', color: '#fb923c' },
  brts: { sub: 'OSM highway=busway (Janmarg)', color: '#f43f5e' },
  roadWorks: { sub: 'OSM highway=construction · status per OSM only', color: '#fde047' },
  airport: { sub: 'OSM aerodrome', color: '#e2e8f0' },
  schools: { sub: 'OSM POIs', color: '#a78bfa' }, hospitals: { sub: 'OSM POIs', color: '#f472b6' }, shopping: { sub: 'OSM POIs', color: '#fbbf24' },
  finance: { sub: 'OSM POIs', color: '#60a5fa' }, parks: { sub: 'OSM POIs', color: '#4ade80' },
  tpSchemes: { sub: 'Boundaries not available as GIS. The official AUDA list of 94 schemes (with sanction dates & F-form PDFs) is searchable — type e.g. “TP 419” in search.', disabled: true },
  dpZones: { sub: 'Not loaded — no authoritative DP-2021 zoning GIS available to this build.', disabled: true },
  floodZones: { sub: 'Not loaded — no authoritative flood hazard dataset obtained.', disabled: true },
  userOverlay: { sub: 'Your file, kept in this browser only', color: '#e879f9' },
};

export function UserOverlayUpload() {
  const input = useRef<HTMLInputElement>(null);
  const { userOverlay, set } = useAtlas();
  const [err, setErr] = useState<string | null>(null);
  async function onFile(f: File) {
    setErr(null);
    try {
      const text = await f.text();
      let geo: any;
      if (/\.kml$/i.test(f.name)) { const { kml } = await import('@tmcw/togeojson'); geo = kml(new DOMParser().parseFromString(text, 'text/xml')); }
      else geo = JSON.parse(text);
      if (geo.type === 'Feature') geo = { type: 'FeatureCollection', features: [geo] };
      if (geo.type !== 'FeatureCollection') throw new Error('Expected a GeoJSON FeatureCollection or KML');
      set({ userOverlay: geo, layers: { ...useAtlas.getState().layers, userOverlay: true } });
      const coords = JSON.stringify(geo).match(/-?\d+\.\d+/g)?.slice(0, 2000).map(Number) ?? [];
      const xs = coords.filter((_, i) => i % 2 === 0), ys = coords.filter((_, i) => i % 2 === 1);
      if (xs.length) set({ fitBounds: { bounds: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], t: Date.now() } });
    } catch (e: any) { setErr(e.message); }
  }
  return <div className="space-y-2">
    <input ref={input} type="file" accept=".geojson,.json,.kml" hidden onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
    <div className="flex gap-2"><Btn size="sm" variant="outline" onClick={() => input.current?.click()}><Upload size={12} />Upload GeoJSON / KML</Btn>
      {userOverlay && <Btn size="sm" variant="ghost" onClick={() => set({ userOverlay: null })}><Trash2 size={12} />Remove ({userOverlay.features.length})</Btn>}</div>
    {err && <p className="text-2xs text-red-300">{err}</p>}
    <p className="text-2xs text-ink-500">Cadastral maps, plot boundaries or survey sketches you own. Processed in your browser; nothing is uploaded. Coordinates must be WGS84 (EPSG:4326).</p>
  </div>;
}

export function LayersPanel() {
  const { layers, toggleLayer } = useAtlas();
  const groups = [...new Set(Object.values(LAYER_DEFS).map((d) => d.group))];
  return (
    <div className="pb-4" data-testid="layers-panel">
      {groups.map((g) => <div key={g}>
        <SectionTitle>{g}</SectionTitle>
        {(Object.keys(LAYER_DEFS) as LayerKey[]).filter((k) => LAYER_DEFS[k].group === g).map((k) => (
          <Toggle key={k} on={layers[k] && !META[k]?.disabled} disabled={META[k]?.disabled} onChange={() => toggleLayer(k)} label={LAYER_DEFS[k].label} sub={META[k]?.sub} color={META[k]?.color} />))}
        {g === 'Custom' && <div className="mt-2 px-2"><UserOverlayUpload /></div>}
      </div>)}
      <div className="mt-4"><Callout>Every layer lists its source. Infrastructure is shown as mapped in OpenStreetMap; proposed or approved government projects are not shown until an official source is imported, so nothing speculative appears as approved.</Callout></div>
    </div>
  );
}
