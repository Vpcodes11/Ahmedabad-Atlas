'use client';
import { useEffect, useState } from 'react';
import { X, ChevronUp, ChevronDown } from 'lucide-react';
import { useAtlas } from '@/lib/store';
import { api } from '@/lib/fetcher';
import { Glass, Spinner, cx } from '../ui';
import ProjectDetail from './ProjectDetail';
import LandDetail from './LandDetail';
import LocalityDetail from './LocalityDetail';
import DeveloperDetail from './DeveloperDetail';
import { BuildingDetail, WardDetail, PoiDetail, StackDetail } from './MiscDetail';

const URL_FOR: Record<string, (id: string) => string> = {
  project: (id) => `/api/projects/${id}`, land: (id) => `/api/land/${id}`, locality: (id) => `/api/localities/${id}`, developer: (id) => `/api/developers/${id}`,
};

export default function DetailPanel() {
  const { selection, select, fly, is3D } = useAtlas();
  const [err, setErr] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const key = selection ? `${selection.type}:${selection.id}` : '';

  useEffect(() => {
    if (!selection) return;
    setErr(null);
    const url = URL_FOR[selection.type];
    if (!url) { if (selection.data?.lon != null && selection.type === 'poi') fly(selection.data.lon, selection.data.lat, 16); return; }
    if (selection.data && (selection.data.project || selection.data.parcel || selection.data.locality || selection.data.developer)) return;
    let cancelled = false;
    api(url(selection.id)).then((data) => {
      if (cancelled) return;
      useAtlas.setState({ selection: { ...selection, data } });
      const pt = data.project ?? data.parcel ?? data.locality;
      if (pt?.lon != null) fly(Number(pt.lon), Number(pt.lat), selection.type === 'locality' ? 13.6 : 16.3, { pitch: is3D ? 60 : 0, bearing: -20 });
      if (data.projects?.features?.length) {
        const xs = data.projects.features.map((f: any) => f.geometry.coordinates[0]), ys = data.projects.features.map((f: any) => f.geometry.coordinates[1]);
        useAtlas.setState({ fitBounds: { bounds: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], t: Date.now() } });
      }
    }).catch((e) => !cancelled && setErr(e.status === 404 ? 'This record was not found or is not public.' : e.message));
    return () => { cancelled = true; };
  }, [key]);

  if (!selection) return null;
  const d = selection.data;
  const body = err ? <div className="p-4 text-sm text-red-300">{err}</div>
    : selection.type === 'building' ? <BuildingDetail data={d} />
    : selection.type === 'ward' ? <WardDetail data={d} />
    : selection.type === 'poi' ? <PoiDetail data={d} />
    : selection.type === 'stack' ? <StackDetail data={d} />
    : !d || !(d.project || d.parcel || d.locality || d.developer) ? <div className="flex items-center gap-2 p-5 text-sm text-ink-400"><Spinner /> Loading record…</div>
    : selection.type === 'project' ? <ProjectDetail d={d} />
    : selection.type === 'land' ? <LandDetail d={d} />
    : selection.type === 'locality' ? <LocalityDetail d={d} />
    : <DeveloperDetail d={d} />;

  return (
    <Glass className={cx('no-print absolute z-30 flex flex-col overflow-hidden',
      'inset-x-0 bottom-14 rounded-b-none md:inset-x-auto md:bottom-3 md:right-2 md:top-[64px] md:w-[440px] md:rounded-xl',
      expanded ? 'top-16' : 'max-h-[58vh] md:max-h-none')}>
      <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-2">
        <span className="text-2xs font-semibold uppercase tracking-[0.14em] text-ink-400">{selection.type === 'land' ? 'Land parcel' : selection.type === 'stack' ? 'Projects at this point' : selection.type}</span>
        <div className="flex items-center gap-1">
          <button className="rounded p-1 text-ink-400 hover:text-white md:hidden" onClick={() => setExpanded(!expanded)} aria-label="Expand">{expanded ? <ChevronDown size={16} /> : <ChevronUp size={16} />}</button>
          <button className="rounded p-1 text-ink-400 hover:text-white" onClick={() => select(null)} aria-label="Close details" data-testid="close-detail"><X size={16} /></button>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto" data-testid="detail-panel">{body}</div>
    </Glass>
  );
}
