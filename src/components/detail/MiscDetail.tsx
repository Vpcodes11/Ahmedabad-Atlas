'use client';
import { KV, SectionTitle, Callout, VerBadge, DemoBadge } from '../ui';
import { useAtlas } from '@/lib/store';
import { STATUS_STYLE } from '@/lib/shared/vocab';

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

export function StackDetail({ data }: { data: any }) {
  const select = useAtlas((s) => s.select);
  const items: any[] = [...(data?.items ?? [])].sort((a, b) => String(a.name).localeCompare(String(b.name)));
  const areaLevel = items.some((i) => i.geo === 'locality');
  return <div className="px-4 pb-6 pt-3" data-testid="stack-detail">
    <h2 className="text-[18px] font-semibold text-white">{items.length} projects at this point</h2>
    {areaLevel && <div className="mt-2"><Callout tone="warn">Most of these only have an area-level location, so they share the area’s reference point. Their real sites are spread across the area.</Callout></div>}
    <div className="mt-3 space-y-0.5">{items.map((p) => <button key={p.id} onClick={() => select({ type: 'project', id: p.id })} className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left hover:bg-white/[0.05]">
      <span className="flex min-w-0 items-center gap-2"><span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: p.color }} /><span className="truncate text-[13px] text-white">{p.name}</span>{p.is_demo && <DemoBadge />}</span>
      <span className="shrink-0 text-2xs text-ink-400">{p.developer ?? ''} · {(STATUS_STYLE[p.status] ?? STATUS_STYLE.unknown).label.split(' /')[0]}</span></button>)}</div>
  </div>;
}
