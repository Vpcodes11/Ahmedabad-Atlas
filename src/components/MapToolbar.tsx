'use client';
import { useState } from 'react';
import { MoreHorizontal } from 'lucide-react';
import { Box, Mountain, Ruler, Pentagon, Target, CalendarRange, Camera, Share2, Home, Check } from 'lucide-react';
import { useAtlas, INITIAL_VIEW } from '@/lib/store';
import { snapshotPNG } from './map/mapRef';
import { download } from '@/lib/fetcher';
import { cx } from './ui';

export default function MapToolbar() {
  const s = useAtlas();
  const [copied, setCopied] = useState(false);
  const [more, setMore] = useState(false);
  const right = s.selection ? 'md:right-[452px]' : 'md:right-[52px]';
  const B = ({ on, label, onClick, children, testid }: any) => (
    <button title={label} aria-label={label} onClick={onClick} data-testid={testid}
      className={cx('grid h-9 w-9 place-items-center transition-colors', on ? 'bg-cyan-400/15 text-cyan-300' : 'text-ink-200 hover:bg-white/[0.07] hover:text-white')}>{children}</button>);
  async function share() {
    try { await navigator.clipboard.writeText(window.location.href); } catch {}
    setCopied(true); setTimeout(() => setCopied(false), 1800);
  }
  return (
    <div className={cx('no-print absolute right-2 top-[64px] z-20 flex flex-col gap-2 transition-[right] duration-300 md:bottom-[132px] md:top-auto max-md:scale-90 max-md:origin-top-right', right)}>
      <div className="flex flex-col overflow-hidden rounded-[10px] border border-white/[0.08] bg-ink-900/90 shadow-lg backdrop-blur-xl">
        <button onClick={() => s.set({ is3D: !s.is3D })} title="Toggle 2D / 3D" data-testid="toggle-3d" className="grid h-9 w-9 place-items-center font-mono text-[11px] font-bold text-cyan-300 hover:bg-white/[0.07]">{s.is3D ? '3D' : '2D'}</button>
        <B label="Terrain (AWS Terrain Tiles)" on={s.terrain} onClick={() => s.set({ terrain: !s.terrain, is3D: true })}><Mountain size={16} /></B>
        <B label="Home view" onClick={() => s.fly(INITIAL_VIEW.lon, INITIAL_VIEW.lat, INITIAL_VIEW.zoom, { pitch: INITIAL_VIEW.pitch, bearing: INITIAL_VIEW.bearing })}><Home size={16} /></B>
      </div>
      <div className="flex flex-col overflow-hidden rounded-[10px] border border-white/[0.08] bg-ink-900/90 shadow-lg backdrop-blur-xl">
        <B label="Measure distance" testid="tool-measure" on={s.tool === 'measure-line'} onClick={() => s.set({ tool: s.tool === 'measure-line' ? 'none' : 'measure-line' })}><Ruler size={16} /></B>
        <B label="Copy shareable link to this view" testid="share-view" onClick={share}>{copied ? <Check size={16} className="text-emerald-400" /> : <Share2 size={16} />}</B>
        <B label={more ? 'Fewer tools' : 'More tools: area, radius, timeline, snapshot'} testid="tool-more" on={more} onClick={() => setMore(!more)}><MoreHorizontal size={16} /></B>
      </div>
      {more && <div className="flex flex-col overflow-hidden rounded-[10px] border border-white/[0.08] bg-ink-900/90 shadow-lg backdrop-blur-xl">
        <B label="Measure / analyse area" testid="tool-area" on={s.tool === 'measure-area'} onClick={() => s.set({ tool: s.tool === 'measure-area' ? 'none' : 'measure-area' })}><Pentagon size={16} /></B>
        <B label="Radius rings 1/3/5/10 km around selection" on={s.radiusRings} onClick={() => s.set({ radiusRings: !s.radiusRings })}><Target size={16} /></B>
        <B label="Historical timeline" testid="tool-timeline" on={s.timelineOpen} onClick={() => { s.set({ timelineOpen: !s.timelineOpen }); if (s.timelineOpen) s.setFilters({ year: undefined }); }}><CalendarRange size={16} /></B>
        <B label="Export map snapshot (PNG)" onClick={() => { const u = snapshotPNG(); if (u) fetch(u).then((r) => r.blob()).then((b) => download(`ahmedabad-atlas-${new Date().toISOString().slice(0, 10)}.png`, b)); }}><Camera size={16} /></B>
      </div>}
      {copied && <div className="absolute right-11 top-[150px] whitespace-nowrap rounded-md bg-emerald-500 px-2 py-1 text-xs font-medium text-ink-950">Link copied — view, layers & filters included</div>}
    </div>
  );
}
