'use client';
import { Search, MousePointerClick, PanelLeft, X } from 'lucide-react';
import { useAtlas, useData } from '@/lib/store';
import { api } from '@/lib/fetcher';
import { Btn } from './ui';

const STEPS = [
  { icon: Search, title: 'Search', text: 'Type a locality (e.g. Shela, Thaltej), a project, a landmark or a RERA number in the bar at the top.' },
  { icon: MousePointerClick, title: 'Click the map', text: 'Coloured circles are projects (fainter = area-level location); yellow shapes are land. Click one for details. Click an area name for its price & amenity summary.' },
  { icon: PanelLeft, title: 'Use the menu', text: 'On the left (bottom on phones): filter projects, switch map layers (metro, wards, schools…), see price heatmaps, compare places and run calculators.' },
];

export default function Welcome() {
  const { welcomeOpen, set, select } = useAtlas();
  const meta = useData((d) => d.meta);
  const real = meta?.counts?.real_projects ?? 0;
  if (!welcomeOpen) return null;
  const close = () => { try { localStorage.setItem('atlas_welcome_v1', '1'); } catch {} set({ welcomeOpen: false }); };
  async function example() {
    close();
    try { const r = await api('/api/projects?locality=shilaj'); const r2 = r.features.length ? r : await api('/api/projects'); const f = r2.features.find((x: any) => x.properties.geo === 'project_site') ?? r2.features[0]; if (f) select({ type: 'project', id: f.id }); } catch {}
  }
  return (
    <div className="no-print fixed inset-0 z-50 grid place-items-center bg-black/55 p-3 backdrop-blur-[2px]" onClick={close} data-testid="welcome">
      <div className="w-full max-w-lg rounded-2xl border border-white/10 bg-ink-900 p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-emerald-400 to-cyan-500 font-mono text-lg font-bold text-ink-950">A</span>
            <div><h2 className="text-lg font-semibold text-white">Welcome to Ahmedabad Atlas</h2><p className="text-[13px] text-ink-300">A 3D map for exploring Ahmedabad real estate.</p></div>
          </div>
          <button onClick={close} aria-label="Close" className="text-ink-400 hover:text-white"><X size={18} /></button>
        </div>
        <ol className="mt-5 space-y-3">
          {STEPS.map(({ icon: I, title, text }, i) => (
            <li key={title} className="flex gap-3">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white/[0.06] text-cyan-300"><I size={16} /></span>
              <div><div className="text-[13.5px] font-medium text-white">{i + 1}. {title}</div><div className="text-[12.5px] leading-relaxed text-ink-300">{text}</div></div>
            </li>))}
        </ol>
        {real > 0 ? <div className="mt-5 rounded-lg border border-cyan-400/25 bg-cyan-400/[0.07] p-3 text-[12.5px] leading-relaxed text-cyan-50/90">
          <b>About the data:</b> {real.toLocaleString('en-IN')} real projects collected from developer websites, official portals (GIFT City, GMRC, AUDA) and the press — every field links to its source. Some projects are only placed at their <b>area</b> (fainter markers) until their exact site is confirmed. Prices are as published and may be out of date.
        </div> : <div className="mt-5 rounded-lg border border-fuchsia-400/25 bg-fuchsia-400/[0.07] p-3 text-[12.5px] leading-relaxed text-fuchsia-100/90">
          <b>About the data:</b> the map, buildings, roads, metro, wards and amenities are real. Projects and land listings shown are sample records marked <span className="rounded border border-fuchsia-400/40 px-1 text-[10px] font-bold">DEMO</span>.
        </div>}
        <div className="mt-5 flex flex-wrap gap-2">
          <Btn variant="primary" onClick={close} data-testid="welcome-start">Start exploring</Btn>
          <Btn variant="outline" onClick={example}>Show me an example project</Btn>
        </div>
        <p className="mt-3 text-2xs text-ink-500">Reopen this any time with “Help” in the menu. Tip: right-drag (or two-finger drag) to tilt and rotate in 3D.</p>
      </div>
    </div>
  );
}
