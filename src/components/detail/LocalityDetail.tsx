'use client';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { GitCompare, FileText } from 'lucide-react';
import { useAtlas } from '@/lib/store';
import { STATUS_STYLE, AREA_BASIS, JURISDICTION_LABEL, inr, num } from '@/lib/shared/vocab';
import { Btn, VerBadge, KV, Stat, SectionTitle, Callout, DemoBadge } from '../ui';
import { SaveButton, ShareButton, Nearby, Provenance } from './shared';

export default function LocalityDetail({ d }: { d: any }) {
  const l = d.locality;
  const { localityCompare, set, setFilters, select } = useAtlas();
  const total = d.projects.reduce((a: number, r: any) => a + Number(r.n), 0);
  const by = (pred: (r: any) => boolean) => d.projects.filter(pred).reduce((a: number, r: any) => a + Number(r.n), 0);
  const avail = d.projects.reduce((a: number, r: any) => a + Number(r.available ?? 0), 0);
  const demoN = by((r) => r.is_demo);
  const trendBases = [...new Set(d.trend.map((t: any) => t.area_basis))] as string[];
  const tdata: any[] = []; for (const t of d.trend) { let row = tdata.find((x) => x.yr === t.yr); if (!row) tdata.push(row = { yr: t.yr }); row[t.area_basis] = Number(t.median); }
  const cats: Record<string, string> = { school: 'Schools', university: 'Universities', hospital: 'Hospitals', clinic: 'Clinics', shopping: 'Shopping centres', workplace: 'Employment / offices', bank: 'Banks', park: 'Parks', metro_station: 'Metro stations' };
  return (
    <div className="px-4 pb-6 pt-3">
      <h2 className="text-[21px] font-semibold text-white" data-testid="detail-title">{l.name}</h2>
      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-2xs"><span className="rounded bg-white/[0.06] px-1.5 py-0.5 capitalize text-ink-200">{l.kind}</span><span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-ink-200">{JURISDICTION_LABEL[l.jurisdiction] ?? l.jurisdiction}</span><VerBadge v={l.verification} /></div>
      <p className="mt-2 text-[12.5px] leading-relaxed text-ink-300">{l.jurisdiction_note}</p>
      {l.description && <p className="mt-1 text-[12px] italic text-orange-200/80">{l.description}</p>}
      <p className="mt-1 text-2xs text-ink-500">Locality description: unavailable (no verified source text). Analysis area: {d.analysisArea.kind === 'osm_boundary' ? `OSM boundary, ${d.analysisArea.km2} km²` : `${d.analysisArea.meters / 1000} km radius around the reference point (no official boundary)`}.</p>
      <div className="mt-3 flex flex-wrap gap-1.5">
        <Btn size="sm" variant="outline" onClick={() => set({ localityCompare: [...localityCompare.filter((s) => s !== l.slug), l.slug].slice(-4) })}><GitCompare size={12} />{localityCompare.includes(l.slug) ? 'In comparison' : 'Compare'}</Btn>
        {localityCompare.length >= 2 && <Btn size="sm" variant="primary" onClick={() => set({ locCmpOpen: true })}>Open comparison ({localityCompare.length})</Btn>}
        <SaveButton type="locality" id={l.slug} /><ShareButton param={`locality:${l.slug}`} />
        <Btn size="sm" variant="ghost" onClick={() => { setFilters({ locality: l.slug }); set({ tab: 'explore' }); }}>Filter map</Btn>
        <a href={`/localities/${l.slug}/report`} target="_blank" className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs text-ink-300 hover:bg-white/[0.06]"><FileText size={12} />Report</a>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-1.5">
        <Stat label="Mapped projects" value={total} sub={demoN ? `${demoN} demo` : undefined} />
        <Stat label="Active" value={by((r) => ['under_construction', 'delayed', 'stalled'].includes(r.status))} accent={STATUS_STYLE.under_construction.color} />
        <Stat label="Completed" value={by((r) => r.status === 'completed')} accent={STATUS_STYLE.completed.color} />
        <Stat label="Upcoming" value={by((r) => r.status === 'upcoming')} accent={STATUS_STYLE.upcoming.color} />
        <Stat label="Avail. units" value={num(avail)} sub="latest obs." />
        <Stat label="OSM buildings" value={num(d.coverage.buildings)} sub={`${num(d.coverage.tall)} ≥20 m`} />
      </div>
      {demoN > 0 && <div className="mt-2"><Callout tone="demo">Project, price and inventory figures for this locality come from DEMO records.</Callout></div>}
      <SectionTitle>Asking rates (latest per project, by area basis)</SectionTitle>
      {d.rates.length === 0 ? <p className="text-[12px] text-ink-400">No price observations.</p> : <table className="w-full text-[12px]"><thead><tr className="text-2xs text-ink-500"><th className="text-left font-normal">Segment · basis</th><th className="font-normal">n</th><th className="text-right font-normal">Median</th><th className="text-right font-normal">Range</th></tr></thead>
        <tbody>{d.rates.map((r: any, i: number) => <tr key={i} className="border-t border-white/[0.04]"><td className="py-1 capitalize">{r.segment} · {AREA_BASIS[r.area_basis]} {r.all_demo && <DemoBadge />}</td><td className="text-center font-mono">{r.n}</td><td className="text-right font-mono">{inr(r.median, { compact: false })}</td><td className="text-right font-mono text-ink-400">{inr(r.min, { compact: false })}–{inr(r.max, { compact: false })}</td></tr>)}</tbody></table>}
      <KV k="Reported transaction rate" v={d.transactions.available ? `${d.transactions.count} records` : null} hint="Registry data not available" />
      <KV k="Residential rental range" v={d.rental?.n > 0 ? `${inr(d.rental.min)} – ${inr(d.rental.max)} /month${d.rental.all_demo ? ' (demo)' : ''}` : null} mono />
      <KV k="Commercial property range" v={d.rates.find((r: any) => r.segment === 'commercial') ? `${inr(d.rates.find((r: any) => r.segment === 'commercial').min, { compact: false })}–${inr(d.rates.find((r: any) => r.segment === 'commercial').max, { compact: false })}/sq ft` : null} mono />
      {tdata.length > 1 && <><SectionTitle>Median asking trend (₹/sq ft)</SectionTitle><div className="h-36"><ResponsiveContainer><LineChart data={tdata} margin={{ left: -8, right: 8, top: 4 }}>
        <CartesianGrid stroke="rgba(255,255,255,.04)" vertical={false} /><XAxis dataKey="yr" stroke="#3a475b" fontSize={10} /><YAxis stroke="#3a475b" fontSize={10} width={44} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
        <Tooltip contentStyle={{ background: '#0b0f15', border: '1px solid rgba(255,255,255,.1)', fontSize: 11 }} />
        {trendBases.map((b, i) => <Line key={b} dataKey={b} name={AREA_BASIS[b]} stroke={['#22d3ee', '#34d399', '#f59e0b'][i]} strokeWidth={2} dot={false} connectNulls />)}</LineChart></ResponsiveContainer></div></>}
      <SectionTitle>Supply & demand indicators</SectionTitle>
      <KV k="Projects under construction" v={num(by((r) => r.status === 'under_construction'))} mono />
      <KV k="Mapped unsold inventory" v={num(avail)} mono />
      <KV k="Registered transactions (demand)" v={null} hint="Requires IGR data" />
      <SectionTitle>Major developers</SectionTitle>
      {d.developers.length === 0 ? <p className="text-[12px] text-ink-400">None mapped.</p> : d.developers.map((x: any) => <button key={x.slug} onClick={() => select({ type: 'developer', id: x.slug })} className="flex w-full justify-between border-b border-white/[0.04] py-1 text-left text-[12px] hover:text-cyan-200"><span>{x.name}</span><span className="font-mono text-ink-400">{x.n}</span></button>)}
      <SectionTitle>Upcoming verified infrastructure</SectionTitle>
      <p className="text-[12px] text-ink-400">No officially sourced proposed/approved infrastructure has been imported yet.</p>
      {d.infra.length > 0 && <><SectionTitle>Transit within 4 km</SectionTitle>{d.infra.map((x: any, i: number) => <div key={i} className="flex justify-between py-0.5 text-[12px]"><span className="truncate">{x.name} <span className="text-2xs text-ink-500">{x.kind.replace('_', ' ')}{x.status === 'unknown' ? ' · status unverified' : ''}</span></span><span className="font-mono text-ink-400">{(x.meters / 1000).toFixed(1)} km</span></div>)}</>}
      {d.poiLists.filter((g: any) => cats[g.category]).map((g: any) => <div key={g.category}><SectionTitle>{cats[g.category]} in area ({g.total})</SectionTitle>
        {(g.items ?? []).map((it: any, i: number) => <div key={i} className="flex justify-between py-0.5 text-[12px]"><span className="truncate">{it.name}</span><span className="font-mono text-ink-400">{(it.meters / 1000).toFixed(1)} km</span></div>)}</div>)}
      {d.wards.length > 0 && <><SectionTitle>AMC wards intersecting (DataMeet)</SectionTitle><p className="text-[12px] text-ink-300">{d.wards.map((w: any) => `${w.code} ${w.name}`).join(' · ')}</p></>}
      <Nearby n={d.nearby} />
      <SectionTitle>Provenance</SectionTitle>
      <Provenance rows={[{ label: 'Locality point / boundary', org: `${l.source_org} (${l.source_license})`, url: l.source_url, date: l.retrieved_on }, { label: 'Jurisdiction', org: 'DataMeet wards + platform editorial', date: '2026-12-10' }]} />
    </div>
  );
}
