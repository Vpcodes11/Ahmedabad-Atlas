'use client';
import type React from 'react';
import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import { Compass, SlidersHorizontal, Layers, Flame, LandPlot, MapPinned, Building2, Bookmark, Info, Calculator, GitCompare, ShieldCheck, LogIn, X, ChevronUp, ChevronDown, HelpCircle } from 'lucide-react';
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
import Welcome from './Welcome';

const MapView = dynamic(() => import('./map/MapView'), { ssr: false, loading: () => <div className="absolute inset-0 grid place-items-center bg-ink-950 text-ink-400">Loading 3D map…</div> });

const NAV: { tab: Exclude<Tab, null>; label: string; short: string; icon: any }[] = [
  { tab: 'explore', label: 'Explore projects', short: 'Projects', icon: Compass },
  { tab: 'filters', label: 'Filters', short: 'Filters', icon: SlidersHorizontal },
  { tab: 'layers', label: 'Map layers', short: 'Layers', icon: Layers },
  { tab: 'analytics', label: 'Market analytics', short: 'Prices', icon: Flame },
  { tab: 'land', label: 'Land intelligence', short: 'Land', icon: LandPlot },
  { tab: 'localities', label: 'Localities', short: 'Areas', icon: MapPinned },
  { tab: 'developers', label: 'Developers', short: 'Builders', icon: Building2 },
  { tab: 'saved', label: 'Saved & collections', short: 'Saved', icon: Bookmark },
];

function RailBtn({ label, short, active, onClick, children, badge, href }: { label: string; short: string; active?: boolean; onClick?: () => void; children: React.ReactNode; badge?: number; href?: string }) {
  const cls = cx('relative flex w-[64px] flex-col items-center gap-0.5 rounded-lg py-1.5 text-[10.5px] leading-tight transition-colors', active ? 'bg-cyan-400/15 text-cyan-200' : 'text-ink-300 hover:bg-white/[0.06] hover:text-white');
  const inner = <>{children}<span>{short}</span>{badge ? <span className="absolute right-2 top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-emerald-500 px-1 text-[9px] font-bold text-ink-950">{badge}</span> : null}</>;
  return href ? <a href={href} title={label} className={cls}>{inner}</a> : <button title={label} aria-label={label} onClick={onClick} className={cls}>{inner}</button>;
}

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
    try { if (!localStorage.getItem('atlas_welcome_v1')) useAtlas.setState({ welcomeOpen: true }); } catch { useAtlas.setState({ welcomeOpen: true }); }
    api('/api/meta').then((m) => useData.getState().setD({ meta: m })).catch(() => {});
    api('/api/auth/me').then((r) => useAtlas.setState({ user: r.user })).catch(() => {});
  }, []);

  const Panel = tab ? PANELS[tab] : null;
  const staff = user && ['super_admin', 'admin', 'data_editor', 'analyst'].includes(user.role);

  return (
    <main className="fixed inset-0 overflow-hidden bg-ink-950 text-ink-100">
      <MapView />

      {/* Navigation rail (desktop) — icons with labels */}
      <nav className="no-print absolute inset-y-0 left-0 z-30 hidden w-[76px] flex-col items-center overflow-y-auto border-r border-white/[0.06] bg-ink-950/90 py-3 backdrop-blur-xl md:flex">
        <a href="/" className="mb-3 grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-emerald-400 to-cyan-500 font-mono text-[15px] font-bold text-ink-950" title="Ahmedabad Atlas">A</a>
        <div className="flex flex-1 flex-col items-center gap-0.5">
          {NAV.map(({ tab: t, label, short, icon: I }) => <RailBtn key={t} label={label} short={short} active={tab === t} onClick={() => set({ tab: tab === t ? null : t })}><I size={18} strokeWidth={1.7} /></RailBtn>)}
          <div className="my-1.5 h-px w-8 bg-white/10" />
          <RailBtn label={`Compare (${compare.length})`} short="Compare" badge={compare.length} onClick={() => set({ compareOpen: true })}><GitCompare size={18} strokeWidth={1.7} /></RailBtn>
          <RailBtn label="Calculators" short="Calculate" onClick={() => set({ calcOpen: true })}><Calculator size={18} strokeWidth={1.7} /></RailBtn>
        </div>
        <div className="mt-2 flex flex-col items-center gap-0.5">
          <RailBtn label="How to use this map" short="Help" onClick={() => set({ welcomeOpen: true })}><HelpCircle size={18} strokeWidth={1.7} /></RailBtn>
          <RailBtn label="Data sources & limitations" short="Sources" active={tab === 'about'} onClick={() => set({ tab: tab === 'about' ? null : 'about' })}><Info size={18} strokeWidth={1.7} /></RailBtn>
          {staff ? <RailBtn label="Admin control centre" short="Admin" href="/admin"><ShieldCheck size={18} strokeWidth={1.7} /></RailBtn>
            : !user && <RailBtn label="Sign in" short="Sign in" href="/login"><LogIn size={18} strokeWidth={1.7} /></RailBtn>}
        </div>
      </nav>

      <TopBar />

      {/* Side panel: floating on desktop, bottom sheet on mobile */}
      {Panel && (
        <Glass className={cx('no-print absolute z-20 flex flex-col overflow-hidden',
          'inset-x-0 bottom-14 rounded-b-none md:bottom-3 md:left-[84px] md:right-auto md:top-[64px] md:w-[360px] md:rounded-xl',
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

      {meta && meta.counts.real_projects === 0 && !tab && (
        <button onClick={() => set({ welcomeOpen: true })} className="no-print absolute left-1/2 top-[62px] z-10 hidden -translate-x-1/2 items-center gap-2 rounded-full border border-fuchsia-400/25 bg-ink-950/85 px-3 py-1 text-2xs text-fuchsia-200 backdrop-blur md:flex">
          <span className="h-1.5 w-1.5 rounded-full bg-fuchsia-400" /> Projects & land shown are sample data · <span className="underline">what’s real?</span>
        </button>
      )}
      <Welcome />

      {/* Mobile bottom navigation */}
      <nav className="no-print absolute inset-x-0 bottom-0 z-30 flex h-14 items-center justify-around border-t border-white/[0.06] bg-ink-950/95 backdrop-blur md:hidden">
        {[NAV[0], NAV[1], NAV[2], NAV[3], NAV[5]].map(({ tab: t, label, short, icon: I }) => <button key={t} aria-label={label} onClick={() => { set({ tab: tab === t ? null : t }); setSheetOpen(true); }} className={cx('flex flex-col items-center gap-0.5 px-2 text-[10px]', tab === t ? 'text-cyan-300' : 'text-ink-300')}><I size={19} />{short}</button>)}
        <button aria-label="Help" onClick={() => set({ welcomeOpen: true })} className="flex flex-col items-center gap-0.5 px-2 text-[10px] text-ink-300"><HelpCircle size={19} />Help</button>
      </nav>

      <CompareModal />
      <LocalityCompareModal />
      <CalculatorsModal />
    </main>
  );
}
