'use client';
import { useEffect, useMemo, useState } from 'react';
import { useAtlas } from '@/lib/store';
import { api } from '@/lib/fetcher';
import { JURISDICTION_LABEL } from '@/lib/shared/vocab';
import { Input, Btn, VerBadge, SectionTitle, Callout, cx } from '../ui';

export function LocalitiesPanel() {
  const { select, selection, localityCompare, set } = useAtlas();
  const [rows, setRows] = useState<any[]>([]);
  const [q, setQ] = useState('');
  useEffect(() => { api('/api/localities').then((r) => setRows(r.points.features.map((f: any) => f.properties))).catch(() => {}); }, []);
  const groups = useMemo(() => {
    const g: Record<string, any[]> = {};
    for (const r of rows.filter((r) => !q || r.name.toLowerCase().includes(q.toLowerCase()))) (g[r.jurisdiction] ??= []).push(r);
    return g;
  }, [rows, q]);
  const toggle = (slug: string) => set({ localityCompare: localityCompare.includes(slug) ? localityCompare.filter((s) => s !== slug) : [...localityCompare, slug].slice(-4) });
  return (
    <div className="space-y-2 pb-4" data-testid="localities-panel">
      <Input placeholder="Filter localities" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="flex items-center justify-between"><span className="text-2xs text-ink-400">{localityCompare.length}/4 selected for comparison</span>
        <Btn size="sm" variant="primary" disabled={localityCompare.length < 2} onClick={() => set({ locCmpOpen: true })} data-testid="open-locality-compare">Compare</Btn></div>
      <Callout>Jurisdiction is derived from the DataMeet ward polygons (vintage unknown) and coarse editorial notes. Municipal, AUDA and regional areas are kept distinct; AUDA limits are not yet loaded.</Callout>
      {Object.entries(groups).map(([j, list]) => <div key={j}>
        <SectionTitle>{JURISDICTION_LABEL[j] ?? j} · {list.length}</SectionTitle>
        {list.map((l) => <div key={l.slug} className={cx('flex items-center gap-2 rounded-md px-2 py-1.5', selection?.id === l.slug ? 'bg-cyan-400/10' : 'hover:bg-white/[0.03]')}>
          <input type="checkbox" checked={localityCompare.includes(l.slug)} onChange={() => toggle(l.slug)} className="accent-emerald-500" aria-label={`Compare ${l.name}`} />
          <button className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left" onClick={() => select({ type: 'locality', id: l.slug })}>
            <span className="truncate text-[13px] text-white">{l.name}</span>
            <span className="flex shrink-0 items-center gap-1.5 text-2xs text-ink-400">{l.projects > 0 && <span className="font-mono">{l.projects}</span>}<VerBadge v={l.verification} compact /></span>
          </button></div>)}
      </div>)}
    </div>
  );
}
