'use client';
import { useEffect, useState } from 'react';
import { useAtlas } from '@/lib/store';
import { api } from '@/lib/fetcher';
import { Input, DemoBadge, Btn, Callout, VerBadge } from '../ui';

export function DevelopersPanel() {
  const { setFilters, filters, select } = useAtlas();
  const [rows, setRows] = useState<any[]>([]); const [q, setQ] = useState('');
  useEffect(() => { const t = setTimeout(() => api(`/api/developers${q ? `?q=${encodeURIComponent(q)}` : ''}`).then(setRows).catch(() => {}), 150); return () => clearTimeout(t); }, [q]);
  return (
    <div className="space-y-2 pb-4" data-testid="developers-panel">
      <Input placeholder="Search developers" value={q} onChange={(e) => setQ(e.target.value)} />
      {filters.developer && <Btn size="sm" variant="outline" onClick={() => setFilters({ developer: undefined })}>Clear developer filter</Btn>}
      <Callout>Developer comparisons show mapped counts only. No ratings or reputational judgements are published.</Callout>
      {rows.map((d) => <div key={d.slug} className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-2.5">
        <div className="flex items-center justify-between gap-2"><button onClick={() => select({ type: 'developer', id: d.slug })} className="truncate text-left text-[13px] font-medium text-white hover:text-cyan-300">{d.name}</button>{d.is_demo ? <DemoBadge /> : <VerBadge v={d.verification} compact />}</div>
        <div className="mt-1.5 grid grid-cols-4 gap-1 text-center font-mono text-[12px]">
          {[['Total', d.total], ['Done', d.completed], ['Active', d.active], ['Upcoming', d.upcoming]].map(([l, v]) => <div key={l as string} className="rounded bg-white/[0.03] py-1"><div className="text-white">{v}</div><div className="font-sans text-[9.5px] uppercase tracking-wider text-ink-500">{l}</div></div>)}
        </div>
        <div className="mt-1.5 truncate text-2xs text-ink-400">{d.localities.slice(0, 5).join(' · ') || 'No mapped projects'}</div>
        <div className="mt-1.5 flex gap-1.5"><Btn size="sm" variant="outline" onClick={() => setFilters({ developer: d.slug })}>Filter map</Btn><Btn size="sm" variant="ghost" onClick={() => select({ type: 'developer', id: d.slug })}>Portfolio</Btn>
          <a className="inline-flex h-7 items-center px-2 text-xs text-ink-400 hover:text-white" href={`/developers/${d.slug}`}>Page ↗</a></div>
      </div>)}
    </div>
  );
}
