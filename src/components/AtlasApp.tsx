'use client';
import type React from 'react';
import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import { Compass, SlidersHorizontal, Layers, Flame, LandPlot, MapPinned, Building2, Bookmark, Info, Calculator, GitCompare, ShieldCheck, LogIn, X, ChevronUp, ChevronDown } from 'lucide-react';
import { useAtlas, useData, type Tab } from '@/lib/store';
import { useUrlState } from '@/lib/urlstate';
import { api } from '@/lib/fetcher';
import { IconBtn, Glass, cx } from './ui';
import TopBar from './TopBar';
import MapToolbar from './MapToolbar';
import Legend from './Legend';
import Timeline from './Timeline';
import ToolResult from './ToolResult';
import { ExplorePanel } from './panels/ExplorePanel';
import { FiltersPanel } from './panels/FiltersPanel';
import { LayersPanel } from './panels/LayersPanel';
import { AnalyticsPanel } from './panels/AnalyticsPanel';
import { LandPanel } from './panels/LandPanel';
import { LocalitiesPanel } from './panels/LocalitiesPanel';
import { DevelopersPanel } from './panels/DevelopersPanel';
import { SavedPanel } from './panels/SavedPanel';
import { AboutPanel } from './panels/AboutPanel';
import DetailPanel from './detail/DetailPanel';
import CompareModal from './modals/CompareModal';
import LocalityCompareModal from './modals/LocalityCompareModal';
import CalculatorsModal from './modals/CalculatorsModal';

const MapView = dynamic(() => import('./map/MapView'), { ssr: false, loading: () => <div className="absolute inset-0 grid place-items-center bg-ink-950 text-ink-400">Loading 3D map…</div> });

const NAV: { tab: Exclude<Tab, null>; label: string; icon: any }[] = [
  { tab: 'explore', label: 'Explore projects', icon: Compass },
  { tab: 'filters', label: 'Filters', icon: SlidersHorizontal },
  { tab: 'layers', label: 'Map layers', icon: Layers },
  { tab: 'analytics', label: 'Market analytics', icon: Flame },
  { tab: 'land', label: 'Land intelligence', icon: LandPlot },
  { tab: 'localities', label: 'Localities', icon: MapPinned },
  { tab: 'developers', label: 'Developers', icon: Building2 },
  { tab: 'saved', label: 'Saved & collections', icon: Bookmark },
];

const PANELS: Record<Exclude<Tab, null>, { title: string; C: () => React.ReactElement }> = {
  explore: { title: 'Explore', C: ExplorePanel }, filters: { title: 'Filters', C: FiltersPanel }, layers: { title: 'Map layers', C: LayersPanel },
  analytics: { title: 'Market analytics', C: AnalyticsPanel }, land: { title: 'Land intelligence', C: LandPanel }, localities: { title: 'Localities', C: LocalitiesPanel },
  developers: { title: 'Developers', C: DevelopersPanel }, saved: { title: 'Saved', C: SavedPanel }, about: { title: 'Data sources & limitations', C: AboutPanel },
};

export default function AtlasApp() {
  useUrlState();
  const { tab, set, selection, compare, user } = useAtlas();
  const meta = useData((d) => d.meta);
  const [sheetOpen, setSheetOpen] = useState(true);

  useEffect(() => {
    api('/api/meta').then((m) => useData.getState().setD({ meta: m })).catch(() => {});
    api('/api/auth/me').then((r) => useAtlas.setState({ user: r.user })).catch(() => {});
    if (window.innerWidth < 768) useAtlas.setState({ tab: null });
  }, []);

  const Panel = tab ? PANELS[tab] : null;
  const staff = user && ['super_admin', 'admin', 'data_editor', 'analyst'].includes(user.role);

  return (
    <main className="fixed inset-0 overflow-hidden bg-ink-950 text-ink-100">
      <MapView />

      {/* Navigation rail (desktop) */}
      <nav className="no-print absolute inset-y-0 left-0 z-30 hidden w-14 flex-col items-center border-r border-white/[0.06] bg-ink-950/90 py-3 backdrop-blur-xl md:flex">
        <a href="/" className="mb-4 grid h-9 w-9 place-items-center rounded-lg bg-gradient-to-br from-emerald-400 to-cyan-500 font-mono text-[15px] font-bold text-ink-950" title="Ahmedabad Atlas">A</a>
        <div className="flex flex-1 flex-col gap-1">
          {NAV.map(({ tab: t, label, icon: I }) => <IconBtn key={t} label={label} active={tab === t} onClick={() => set({ tab: tab === t ? null : t })}><I size={18} strokeWidth={1.7} /></IconBtn>)}
          <div className="my-1 h-px w-6 self-center bg-white/10" />
          <IconBtn label={`Compare (${compare.length})`} onClick={() => set({ compareOpen: true })} className="relative"><GitCompare size={18} strokeWidth={1.7} />{compare.length > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-4 w-4 place-items-center rounded-full bg-emerald-500 text-[9px] font-bold text-ink-950">{compare.length}</span>}</IconBtn>
          <IconBtn label="Calculators" onClick={() => set({ calcOpen: true })}><Calculator size={18} strokeWidth={1.7} /></IconBtn>
        </div>
        <div className="flex flex-col gap-1">
          <IconBtn label="Data sources & limitations" active={tab === 'about'} onClick={() => set({ tab: tab === 'about' ? null : 'about' })}><Info size={18} strokeWidth={1.7} /></IconBtn>
          {staff ? <a href="/admin" title="Admin control centre" className="grid h-9 w-9 place-items-center rounded-md text-ink-300 hover:bg-white/[0.06] hover:text-white"><ShieldCheck size={18} strokeWidth={1.7} /></a>
            : !user && <a href="/login" title="Sign in" className="grid h-9 w-9 place-items-center rounded-md text-ink-300 hover:bg-white/[0.06] hover:text-white"><LogIn size={18} strokeWidth={1.7} /></a>}
        </div>
      </nav>

      <TopBar />

      {/* Side panel: floating on desktop, bottom sheet on mobile */}
      {Panel && (
        <Glass className={cx('no-print absolute z-20 flex flex-col overflow-hidden',
          'inset-x-0 bottom-14 rounded-b-none md:bottom-3 md:left-[64px] md:right-auto md:top-[64px] md:w-[360px] md:rounded-xl',
          sheetOpen ? 'max-h-[62vh] md:max-h-none' : 'max-h-12 md:max-h-none')}>
          <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-2.5">
            <h2 className="text-[13px] font-semibold tracking-wide text-white">{Panel.title}</h2>
            <div className="flex items-center">
              <button className="rounded p-1 text-ink-400 hover:text-white md:hidden" onClick={() => setSheetOpen(!sheetOpen)} aria-label="Toggle sheet">{sheetOpen ? <ChevronDown size={16} /> : <ChevronUp size={16} />}</button>
              <button className="rounded p-1 text-ink-400 hover:text-white" onClick={() => set({ tab: null })} aria-label="Close panel"><X size={16} /></button>
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3"><Panel.C /></div>
        </Glass>
      )}

      {selection && <DetailPanel />}
      <MapToolbar />
      <Legend />
      <Timeline />
      <ToolResult />

      {meta && meta.counts.real_projects === 0 && (
        <button onClick={() => set({ tab: 'about' })} className="no-print absolute left-1/2 top-[60px] z-10 hidden -translate-x-1/2 items-center gap-2 rounded-full border border-fuchsia-400/25 bg-ink-950/85 px-3 py-1 text-2xs text-fuchsia-200 backdrop-blur md:flex">
          <span className="h-1.5 w-1.5 rounded-full bg-fuchsia-400" /> Project & land records are DEMO data · geography, wards, metro & amenities are real open data · <span className="underline">details</span>
        </button>
      )}

      {/* Mobile bottom navigation */}
      <nav className="no-print absolute inset-x-0 bottom-0 z-30 flex h-14 items-center justify-around border-t border-white/[0.06] bg-ink-950/95 backdrop-blur md:hidden">
        {NAV.slice(0, 5).map(({ tab: t, label, icon: I }) => <IconBtn key={t} label={label} active={tab === t} onClick={() => { set({ tab: tab === t ? null : t }); setSheetOpen(true); }}><I size={19} /></IconBtn>)}
        <IconBtn label="More: localities" active={tab === 'localities'} onClick={() => set({ tab: 'localities' })}><MapPinned size={19} /></IconBtn>
      </nav>

      <CompareModal />
      <LocalityCompareModal />
      <CalculatorsModal />
    </main>
  );
}
