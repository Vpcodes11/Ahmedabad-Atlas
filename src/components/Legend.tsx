'use client';
import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { useAtlas } from '@/lib/store';
import { STATUS_STYLE, CATEGORY_STYLE, LAND_COLOR } from '@/lib/shared/vocab';
import { cx } from './ui';

export default function Legend() {
  const [open, setOpen] = useState(false);
  const { layers, tab, timelineOpen } = useAtlas();
  const Row = ({ c, l, ring, line, dash }: { c: string; l: string; ring?: boolean; line?: boolean; dash?: boolean }) => (
    <div className="flex items-center gap-2 text-[11px] text-ink-200">
      {line ? <span className="h-0 w-4 border-t-2" style={{ borderColor: c, borderStyle: dash ? 'dashed' : 'solid' }} />
        : <span className="h-2.5 w-2.5 rounded-full" style={ring ? { border: `2px solid ${c}`, background: '#0b0f15' } : { background: c, boxShadow: '0 0 0 1.5px #f8fafc' }} />}{l}</div>);
  return (
    <div className={cx('no-print absolute z-10 hidden md:block', tab ? 'left-[454px]' : 'left-[86px]', timelineOpen ? 'bottom-[118px]' : 'bottom-[38px]')}>
      <div className="w-[214px] rounded-xl border border-white/[0.07] bg-ink-900/85 shadow-lg backdrop-blur-xl">
        <button onClick={() => setOpen(!open)} className="flex w-full items-center justify-between px-3 py-2 text-2xs font-semibold uppercase tracking-[0.14em] text-ink-400">Legend {open ? <ChevronDown size={13} /> : <ChevronUp size={13} />}</button>
        {open && <div className="space-y-1 px-3 pb-3">
          {layers.projects && <>
            <Row c={STATUS_STYLE.completed.color} l="Completed / ready-to-move" />
            <Row c={STATUS_STYLE.under_construction.color} l="Under construction" />
            <Row c={STATUS_STYLE.upcoming.color} l="Upcoming / pre-launch" />
            <Row c={STATUS_STYLE.delayed.color} l="Delayed / stalled (verified only)" />
            <Row c={CATEGORY_STYLE.commercial.color!} l="Commercial" />
            <Row c={CATEGORY_STYLE.plotted.color!} l="Plotted development" />
            <Row c={STATUS_STYLE.unknown.color} l="Inactive / status unavailable" />
            <Row c="#a3a3a3" ring l="Hollow marker = DEMO record" />
          </>}
          {layers.land && <Row c={LAND_COLOR} l="Land available for sale" />}
          {layers.metro && <Row c="#22d3ee" line l="Metro (OSM, status unverified)" />}
          {layers.highways && <Row c="#f59e0b" line l="Highway / ring road" />}
          {layers.flyovers && <Row c="#fb923c" line l="Flyover / bridge" />}
          {layers.rail && <Row c="#cbd5e1" line dash l="Railway" />}
          {layers.wards && <Row c="#5eead4" line l="AMC ward (DataMeet)" />}
          {layers.buildings && <div className="pt-1 text-[10.5px] leading-snug text-ink-400">3D buildings: OSM footprints. Heights are OSM-tagged or OpenMapTiles defaults — treat as estimated.</div>}
        </div>}
      </div>
    </div>
  );
}
