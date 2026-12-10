'use client';
import { KV, SectionTitle, Callout, VerBadge } from '../ui';

export function BuildingDetail({ data }: { data: any }) {
  const p = data?.props ?? {};
  return <div className="px-4 pb-6 pt-3">
    <h2 className="text-[18px] font-semibold text-white" data-testid="detail-title">Building footprint</h2>
    <div className="mt-1"><VerBadge v="user_submitted" /> <span className="text-2xs text-ink-400">OpenStreetMap</span></div>
    <SectionTitle>Geometry</SectionTitle>
    <KV k="Rendered height" v={p.render_height != null ? `${p.render_height} m` : null} mono />
    <KV k="Base height" v={p.render_min_height != null ? `${p.render_min_height} m` : null} mono />
    <KV k="Approx. floors (÷3.2 m)" v={p.render_height ? Math.max(1, Math.round(p.render_height / 3.2)) : null} mono />
    <KV k="Clicked at" v={data?.lat ? `${data.lat.toFixed(5)}, ${data.lon.toFixed(5)}` : null} mono />
    <div className="mt-3"><Callout tone="warn">Height classification: <b>estimated</b>. OpenMapTiles derives render height from OSM height or building:levels tags when present, otherwise from a default. It is not a surveyed height.</Callout></div>
    <p className="mt-2 text-2xs text-ink-500">Improve this building in OpenStreetMap: <a className="text-cyan-300" target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/edit#map=19/${data?.lat}/${data?.lon}`}>edit on OSM ↗</a></p>
  </div>;
}
export function WardDetail({ data }: { data: any }) {
  return <div className="px-4 pb-6 pt-3">
    <h2 className="text-[18px] font-semibold text-white" data-testid="detail-title">Ward {data?.code} · {data?.name}</h2>
    <div className="mt-1"><VerBadge v={data?.verification} /></div>
    <KV k="Jurisdiction" v={data?.jurisdiction} /><KV k="Area" v={data?.area_km2 && `${data.area_km2} km²`} mono />
    <KV k="Source" v={`${data?.source_org ?? ''} · ${data?.license ?? ''}`} /><KV k="Retrieved" v={String(data?.retrieved_on ?? '').slice(0, 10)} mono />
    <div className="mt-3"><Callout tone="warn">{data?.notes}</Callout></div>
  </div>;
}
export function PoiDetail({ data }: { data: any }) {
  return <div className="px-4 pb-6 pt-3">
    <h2 className="text-[18px] font-semibold text-white" data-testid="detail-title">{data?.name}</h2>
    <div className="mt-1 text-[12px] capitalize text-ink-300">{String(data?.kind ?? data?.category ?? '').replace(/_/g, ' ')}</div>
    <KV k="Status" v={data?.status === 'unknown' ? 'Not independently verified' : data?.status} />
    <KV k="Coordinates" v={data?.lat && `${Number(data.lat).toFixed(5)}, ${Number(data.lon).toFixed(5)}`} mono />
    <KV k="Source" v="OpenStreetMap contributors (ODbL)" />
  </div>;
}
