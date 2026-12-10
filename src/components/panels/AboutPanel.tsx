'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/fetcher';
import { useData } from '@/lib/store';
import { VERIFICATION } from '@/lib/shared/vocab';
import { SectionTitle, Callout, cx } from '../ui';

export function AboutPanel() {
  const [src, setSrc] = useState<any[]>([]);
  const meta = useData((d) => d.meta);
  useEffect(() => { api('/api/sources').then(setSrc).catch(() => {}); }, []);
  return (
    <div className="space-y-2 pb-6 text-[12.5px]" data-testid="about-panel">
      {meta && <div className="grid grid-cols-3 gap-1.5 text-center">
        {[['Real projects', meta.counts.real_projects], ['Demo projects', meta.counts.projects - meta.counts.real_projects], ['Localities', meta.counts.localities], ['AMC wards', meta.counts.wards], ['OSM amenities', meta.counts.pois], ['Real parcels', meta.counts.real_parcels]].map(([l, v]) =>
          <div key={l} className="rounded-md bg-white/[0.03] py-1.5"><div className="font-mono text-white">{v}</div><div className="text-[9.5px] uppercase tracking-wider text-ink-500">{l}</div></div>)}
      </div>}
      <Callout tone="demo"><b>What is real:</b> the map geography, 3D building footprints, roads, metro/rail, amenities (OpenStreetMap), ward polygons (DataMeet) and locality points (Nominatim). <b>What is demo:</b> every project, developer, price, inventory and land listing currently in the database — flagged DEMO and generated only to exercise the interface.</Callout>
      <SectionTitle>Provenance classes</SectionTitle>
      {Object.entries(VERIFICATION).map(([k, v]) => <div key={k} className="flex items-center gap-2 py-0.5"><span className="h-2 w-2 rounded-full" style={{ background: v.color }} /><span className="text-ink-100">{v.label}</span></div>)}
      <SectionTitle>Source & licensing register</SectionTitle>
      {src.map((s) => <div key={s.id} className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-2.5">
        <div className="flex items-start justify-between gap-2"><div className="font-medium text-white">{s.name}</div>
          <span className={cx('shrink-0 rounded px-1.5 py-px text-2xs', s.status === 'active' ? 'bg-emerald-500/15 text-emerald-300' : s.status === 'manual' ? 'bg-amber-500/15 text-amber-200' : 'bg-white/[0.06] text-ink-400')}>{s.status === 'active' ? 'in use' : s.status === 'manual' ? 'manual import' : s.status}</span></div>
        <div className="text-2xs text-ink-400">{s.organization} · {s.license ?? 'licence n/a'} · checked {s.last_checked?.slice(0, 10)}</div>
        {s.terms_notes && <div className="mt-1 text-2xs leading-relaxed text-ink-300">{s.terms_notes}</div>}
        {s.url && <a href={s.url} target="_blank" rel="noreferrer" className="mt-1 inline-block text-2xs text-cyan-300 hover:underline">{s.url}</a>}
      </div>)}
      <SectionTitle>Known limitations</SectionTitle>
      <ul className="list-disc space-y-1 pl-4 text-ink-300">
        <li>GujRERA, AMC and IGR (registered sale) portals were not reachable or offer no verified API; their data must be imported manually by authorised editors.</li>
        <li>OSM building coverage in Ahmedabad is incomplete; extrusion heights are estimates unless OSM has height/levels tags.</li>
        <li>Ward polygons are a community digitisation of unknown date and may not match current AMC delimitation.</li>
        <li>AUDA limits, TP schemes, DP zoning and flood-prone areas are not loaded.</li>
        <li>Distances are straight-line. No licensed routing service is configured, so travel-time isochrones are unavailable.</li>
        <li>Satellite imagery is Sentinel-2 at ~10 m resolution; configure a licensed high-resolution provider for parcel-level imagery.</li>
      </ul>
    </div>
  );
}
