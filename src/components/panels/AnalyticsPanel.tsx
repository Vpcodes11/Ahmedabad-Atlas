'use client';
import { useEffect, useState } from 'react';
import { useAtlas, useData } from '@/lib/store';
import { api } from '@/lib/fetcher';
import { num, inr } from '@/lib/shared/vocab';
import { SectionTitle, Callout, Select, Spinner, Btn, cx } from '../ui';
import { MarketHistory } from './MarketHistory';

const HEAT: [string, string][] = [
  ['residential_asking', 'Residential asking prices'], ['transactions', 'Registered transaction prices'], ['commercial_asking', 'Commercial asking prices'],
  ['land_asking', 'Land asking prices'], ['rental', 'Rental prices'], ['rental_yield', 'Gross rental yield'], ['appreciation', 'Historical price appreciation'],
  ['development_density', 'Development density (OSM building coverage)'], ['inventory', 'Available inventory'], ['construction', 'Construction activity'],
  ['transaction_activity', 'Transaction activity'], ['population', 'Population density'],
];

export function AnalyticsPanel() {
  const { heatmap, heatmapBasis, set, filters } = useAtlas();
  const heat = useData((d) => d.heat);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    if (!heatmap) { useData.getState().setD({ heat: null }); return; }
    setLoading(true);
    const p = new URLSearchParams({ layer: heatmap }); if (heatmapBasis) p.set('basis', heatmapBasis); if (filters.includeDemo === false) p.set('includeDemo', '0');
    api(`/api/heatmap?${p}`).then((h) => useData.getState().setD({ heat: h })).catch(() => {}).finally(() => setLoading(false));
  }, [heatmap, heatmapBasis, filters.includeDemo]);
  const m = heat?.meta;
  const fmt = (v: number) => (m?.unit?.startsWith('₹') ? inr(v, { compact: m.unit.includes('month') ? true : false }) : num(v, m?.unit?.includes('%') ? 1 : 0));
  return (
    <div className="space-y-2 pb-4" data-testid="analytics-panel">
      <SectionTitle right={loading && <Spinner />}>Heatmap layer</SectionTitle>
      <div className="space-y-0.5">
        <button onClick={() => set({ heatmap: null })} className={cx('w-full rounded-md px-2.5 py-1.5 text-left text-[12.5px]', !heatmap ? 'bg-white/[0.07] text-white' : 'text-ink-300 hover:bg-white/[0.04]')}>None</button>
        {HEAT.map(([k, l]) => <button key={k} onClick={() => set({ heatmap: k })} className={cx('w-full rounded-md px-2.5 py-1.5 text-left text-[12.5px]', heatmap === k ? 'bg-cyan-400/10 text-cyan-100' : 'text-ink-300 hover:bg-white/[0.04]')}>{l}</button>)}
      </div>
      {heatmap?.endsWith('_asking') && heatmap !== 'land_asking' && <div className="pt-2"><Select value={heatmapBasis ?? ''} onChange={(e) => set({ heatmapBasis: e.target.value || null })} aria-label="Area basis">
        <option value="">All area bases (mixed — warning)</option><option value="carpet">Carpet area only</option><option value="super_builtup">Super built-up area only</option><option value="builtup">Built-up area only</option></Select></div>}
      {heat && !heat.available && <Callout tone="warn"><b>{m?.label}: no data.</b> {heat.reason} Nothing is interpolated or invented for this layer.</Callout>}
      {heat?.available && m && <div className="space-y-2 rounded-lg border border-white/[0.06] bg-white/[0.02] p-3 text-[12px]">
        <div className="font-medium text-white">{m.label}</div>
        <div className="h-2 rounded-full" style={{ background: 'linear-gradient(90deg, rgba(14,116,144,.7), #22d3ee, #a3e635, #facc15, #f97316)' }} />
        <div className="flex justify-between font-mono text-2xs text-ink-300"><span>{fmt(m.p10)}</span><span>p50 {fmt(m.p50)}</span><span>{fmt(m.p90)}</span></div>
        <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-2xs text-ink-300">
          <span>Unit</span><span className="text-right text-ink-100">{m.unit}</span>
          <span>Sample size</span><span className="text-right font-mono text-ink-100">{m.sampleSize}</span>
          <span>Date range</span><span className="text-right font-mono text-ink-100">{m.dateFrom} → {m.dateTo}</span>
          <span>Range</span><span className="text-right font-mono text-ink-100">{fmt(m.min)} – {fmt(m.max)}</span>
          <span>Sources</span><span className="text-right text-ink-100">{m.sources.join(', ')}</span>
          {m.areaBases?.length > 0 && <><span>Area basis</span><span className="text-right text-ink-100">{m.areaBases.join(', ')}</span></>}
        </div>
        {m.demoShare > 0 && <Callout tone="demo">{Math.round(m.demoShare * 100)}% of points are DEMO records with synthetic values.</Callout>}
        {m.mixedBasisWarning && <Callout tone="warn">{m.mixedBasisWarning}</Callout>}
        {m.note && <Callout tone="warn">{m.note}</Callout>}
        <p className="text-2xs text-ink-500">Surface is a kernel-density visual interpolation between observed points (marked as estimated); exact observed values appear as dots from zoom 12.5.</p>
      </div>}
      <SectionTitle>Market history (published reports)</SectionTitle>
      <MarketHistory />
      <SectionTitle>Project timeline</SectionTitle>
      <Btn size="sm" variant="outline" onClick={() => set({ timelineOpen: true })}>Open historical timeline</Btn>
    </div>
  );
}
