'use client';
import { useAtlas } from '@/lib/store';
import { STATUS_STYLE } from '@/lib/shared/vocab';
import { Btn, DemoBadge, VerBadge, KV, Stat, SectionTitle, Callout } from '../ui';

export default function DeveloperDetail({ d }: { d: any }) {
  const dev = d.developer; const fs = d.projects.features;
  const { setFilters, select, set } = useAtlas();
  const count = (s: string[]) => fs.filter((f: any) => s.includes(f.properties.status)).length;
  return (
    <div className="px-4 pb-6 pt-3">
      <h2 className="text-[20px] font-semibold text-white" data-testid="detail-title">{dev.name}</h2>
      <div className="mt-1 flex gap-1.5">{dev.is_demo && <DemoBadge />}<VerBadge v={dev.verification} /></div>
      {dev.is_demo && <div className="mt-2"><Callout tone="demo">Fictional developer used for demonstration.</Callout></div>}
      <div className="mt-3 grid grid-cols-4 gap-1.5"><Stat label="Total" value={fs.length} /><Stat label="Done" value={count(['completed'])} accent={STATUS_STYLE.completed.color} /><Stat label="Active" value={count(['under_construction', 'delayed', 'stalled'])} accent={STATUS_STYLE.under_construction.color} /><Stat label="Upcoming" value={count(['upcoming'])} accent={STATUS_STYLE.upcoming.color} /></div>
      <div className="mt-3 flex gap-1.5"><Btn size="sm" variant="primary" onClick={() => { setFilters({ developer: dev.slug }); set({ tab: 'explore' }); }}>Filter map to portfolio</Btn><a href={`/developers/${dev.slug}`} className="inline-flex h-7 items-center px-2 text-xs text-ink-300 hover:text-white">Developer page ↗</a></div>
      <SectionTitle>Published business contact</SectionTitle>
      <KV k="Website" v={dev.website && <a href={dev.website} target="_blank" rel="noreferrer" className="text-cyan-300">{dev.website}</a>} /><KV k="Phone" v={dev.phone} /><KV k="Email" v={dev.email} /><KV k="Office" v={dev.office_address} />
      <SectionTitle>Geographic portfolio</SectionTitle>
      {fs.map((f: any) => <button key={f.id} onClick={() => select({ type: 'project', id: f.id })} className="flex w-full justify-between border-b border-white/[0.04] py-1.5 text-left text-[12px] hover:text-cyan-200"><span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: f.properties.color }} />{f.properties.name}</span><span className="text-ink-400">{f.properties.locality} · {f.properties.launch_year ?? '—'}</span></button>)}
      <p className="mt-3 text-2xs text-ink-500">Counts reflect mapped records only. No reputational ratings are published. Source: {dev.source_org ?? 'unknown'}.</p>
    </div>
  );
}
