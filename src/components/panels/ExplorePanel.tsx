'use client';
import { useMemo, useState } from 'react';
import { Download, GitCompare, Maximize2 } from 'lucide-react';
import { useAtlas, useData } from '@/lib/store';
import { filtersToParams, activeFilterCount } from '@/lib/shared/filters';
import { STATUS_STYLE, AREA_BASIS, inr, num } from '@/lib/shared/vocab';
import { Btn, DemoBadge, Select, Spinner, Toggle, Callout, cx } from '../ui';

export function ExplorePanel() {
  const { filters, setFilters, select, selection, addCompare, compare, set, bbox } = useAtlas();
  const { projects, projectsLoading } = useData();
  const [sort, setSort] = useState('name');
  const inView = useMemo(() => {
    if (!bbox) return projects.features;
    const [w, s, e, n] = bbox;
    return projects.features.filter((f: any) => { const [x, y] = f.geometry.coordinates; return x >= w && x <= e && y >= s && y <= n; });
  }, [projects, bbox]);
  const sorted = useMemo(() => [...inView].sort((a: any, b: any) => {
    const A = a.properties, B = b.properties;
    if (sort === 'rate') return (A.asking_rate ?? 1e12) - (B.asking_rate ?? 1e12);
    if (sort === 'rate_desc') return (B.asking_rate ?? -1) - (A.asking_rate ?? -1);
    if (sort === 'launch') return (B.launch_year ?? 0) - (A.launch_year ?? 0);
    if (sort === 'available') return (B.available_units ?? -1) - (A.available_units ?? -1);
    return A.name.localeCompare(B.name);
  }), [inView, sort]);
  const demo = inView.filter((f: any) => f.properties.is_demo).length;
  const exp = (format: string) => { const p = filtersToParams(filters); p.set('type', 'projects'); p.set('format', format); window.location.href = `/api/export?${p}`; };
  const fit = () => {
    if (!projects.features.length) return;
    const xs = projects.features.map((f: any) => f.geometry.coordinates[0]), ys = projects.features.map((f: any) => f.geometry.coordinates[1]);
    set({ fitBounds: { bounds: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], t: Date.now() } });
  };
  const nf = activeFilterCount(filters);
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="text-[12.5px] text-ink-300"><span className="font-mono text-lg font-semibold text-white" data-testid="result-count">{inView.length}</span> projects in view {projectsLoading && <Spinner className="ml-1 align-middle" />}</div>
        <Select value={sort} onChange={(e) => setSort(e.target.value)} className="w-[140px]" aria-label="Sort">
          <option value="name">Name A–Z</option><option value="rate">Asking rate ↑</option><option value="rate_desc">Asking rate ↓</option><option value="launch">Newest launch</option><option value="available">Most available</option>
        </Select>
      </div>
      <div className="flex flex-wrap gap-1.5">
        <Btn size="sm" variant="outline" onClick={() => set({ tab: 'filters' })}>Filters{nf > 0 && <span className="rounded bg-emerald-500 px-1 text-2xs font-bold text-ink-950">{nf}</span>}</Btn>
        <Btn size="sm" variant="outline" onClick={fit}><Maximize2 size={12} />Fit all</Btn>
        <Btn size="sm" variant="ghost" onClick={() => exp('csv')}><Download size={12} />CSV</Btn>
        <Btn size="sm" variant="ghost" onClick={() => exp('geojson')}>GeoJSON</Btn>
        <Btn size="sm" variant="ghost" onClick={() => exp('kml')}>KML</Btn>
      </div>
      <Toggle on={filters.includeDemo !== false} onChange={(v) => setFilters({ includeDemo: v })} label="Show demo records" sub="Synthetic projects used to exercise the interface. Turn off to see only real records." />
      {demo > 0 && <Callout tone="demo">{demo} of {inView.length} records in view are <b>DEMO</b> data with synthetic values. No verified project records have been imported yet — see Data sources.</Callout>}
      <div className="-mx-1 space-y-1" data-testid="results-list">
        {sorted.slice(0, 300).map((f: any) => {
          const p = f.properties; const st = STATUS_STYLE[p.status] ?? STATUS_STYLE.unknown; const inCmp = compare.some((c) => c.id === p.id);
          return (
            <div key={p.id} className={cx('group rounded-lg border px-2.5 py-2 transition-colors', selection?.id === p.id ? 'border-cyan-400/40 bg-cyan-400/[0.06]' : 'border-transparent hover:border-white/[0.06] hover:bg-white/[0.03]')}>
              <button className="block w-full text-left" onClick={() => select({ type: 'project', id: p.id })}>
                <div className="flex items-start gap-2">
                  <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full" style={p.is_demo ? { border: `2px solid ${p.color}` } : { background: p.color }} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5"><span className="truncate text-[13px] font-medium text-white">{p.name}</span>{p.is_demo && <DemoBadge />}</div>
                    <div className="truncate text-2xs text-ink-400">{p.developer ?? 'Developer unavailable'} · {p.locality ?? '—'}</div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-2xs">
                      <span style={{ color: p.color }}>{(p.status === 'delayed' || p.status === 'stalled') && !p.status_verified ? `${p.status === 'delayed' ? 'Delayed' : 'Stalled'} (unverified)` : st.label.split(' /')[0]}</span>
                      <span className="font-mono text-ink-200" title={p.asking_basis ? AREA_BASIS[p.asking_basis] : ''}>{p.asking_rate ? `${inr(p.asking_rate, { compact: false })}/sq ft` : 'Rate n/a'}{p.asking_basis && p.asking_rate ? <span className="text-ink-500"> {p.asking_basis === 'super_builtup' ? 'SBA' : p.asking_basis}</span> : null}</span>
                      {p.available_units != null && <span className="text-ink-400">{num(p.available_units)} avail.</span>}
                      {p.configurations?.length > 0 && <span className="text-ink-400">{p.configurations.join(', ')}</span>}
                    </div>
                  </div>
                </div>
              </button>
              <button onClick={() => addCompare({ type: 'project', id: p.id, name: p.name })} className={cx('mt-1 hidden items-center gap-1 text-2xs group-hover:flex', inCmp ? 'flex text-emerald-400' : 'text-ink-400 hover:text-white')}><GitCompare size={11} />{inCmp ? 'In comparison' : 'Add to compare'}</button>
            </div>);
        })}
        {!inView.length && !projectsLoading && <div className="py-8 text-center text-[12.5px] text-ink-400">No projects match in this view.<br />Zoom out or relax filters.</div>}
      </div>
    </div>
  );
}
