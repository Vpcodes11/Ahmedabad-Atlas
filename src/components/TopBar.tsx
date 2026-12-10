'use client';
import { useEffect, useRef, useState } from 'react';
import { Search, Sparkles, Loader2, CornerDownLeft, LogOut, User } from 'lucide-react';
import { useAtlas, type Basemap } from '@/lib/store';
import { api } from '@/lib/fetcher';
import { paramsToFilters } from '@/lib/shared/filters';
import { Glass, DemoBadge, cx, Btn } from './ui';

const EXAMPLES = ['Show under-construction projects in South Bopal', '3 BHK projects under ₹1 crore', 'Compare Shela with Shilaj', 'Find available land near SP Ring Road', 'Commercial projects launched in the last two years', 'Residential projects close to metro stations'];

export default function TopBar() {
  const { set, select, fly, basemap, user, filters } = useAtlas();
  const [q, setQ] = useState('');
  const [mode, setMode] = useState<'search' | 'ask'>('search');
  const [res, setRes] = useState<any>(null);
  const [ans, setAns] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (mode !== 'search' || q.trim().length < 2) { setRes(null); return; }
    const ctl = new AbortController();
    const t = setTimeout(() => { setLoading(true); api(`/api/search?q=${encodeURIComponent(q)}`, { signal: ctl.signal }).then(setRes).catch(() => {}).finally(() => setLoading(false)); }, 160);
    return () => { clearTimeout(t); ctl.abort(); };
  }, [q, mode]);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    window.addEventListener('mousedown', h); return () => window.removeEventListener('mousedown', h);
  }, []);

  async function ask(text = q) {
    if (text.trim().length < 2) return;
    setLoading(true); setOpen(true); setQ(text);
    try { setAns(await api('/api/assistant', { method: 'POST', body: JSON.stringify({ q: text, includeDemo: filters.includeDemo !== false }) })); }
    catch (e: any) { setAns({ answer: [e.message], error: true }); } finally { setLoading(false); }
  }

  function pick(type: string, it: any) {
    setOpen(false);
    if (type === 'project') { select({ type: 'project', id: it.id }); }
    else if (type === 'locality') { select({ type: 'locality', id: it.id }); }
    else if (type === 'developer') { useAtlas.getState().setFilters({ developer: it.id }); select({ type: 'developer', id: it.id }); }
    else if (type === 'land') { select({ type: 'land', id: it.id }); }
    else if (type === 'poi') { select({ type: 'poi', id: String(it.id), data: { name: it.title, category: it.subtitle, lon: it.lon, lat: it.lat } }); fly(it.lon, it.lat, 16); }
    else if (type === 'tp') { if (it.document_url) window.open(it.document_url, '_blank', 'noopener'); if (it.lon != null) fly(it.lon, it.lat, 13.5); }
    else if (it.lon != null) fly(it.lon, it.lat, type === 'ward' ? 13.5 : 16);
  }

  function applyAnswer() {
    if (!ans) return;
    if (ans.compare) { set({ localityCompare: ans.compare, locCmpOpen: true }); }
    else if (ans.land) { set({ tab: 'land' }); }
    else if (ans.query != null) { useAtlas.setState({ filters: paramsToFilters(new URLSearchParams(ans.query)), tab: 'explore' }); }
    setOpen(false);
  }

  return (
    <div className="no-print pointer-events-none absolute left-0 right-0 top-0 z-30 flex items-start gap-2 p-2 md:left-[76px] md:p-3">
      <div ref={box} className="pointer-events-auto relative w-full max-w-[560px]">
        <Glass className="flex h-11 items-center gap-1 px-1.5">
          <div className="flex rounded-md bg-white/[0.04] p-0.5">
            <button onClick={() => { setMode('search'); setAns(null); }} className={cx('flex h-8 items-center gap-1 rounded px-2 text-xs', mode === 'search' ? 'bg-white/10 text-white' : 'text-ink-400')} aria-label="Search mode"><Search size={14} /><span className="hidden sm:inline">Search</span></button>
            <button onClick={() => { setMode('ask'); setRes(null); setOpen(true); }} className={cx('flex h-8 items-center gap-1 rounded px-2 text-xs', mode === 'ask' ? 'bg-cyan-400/15 text-cyan-200' : 'text-ink-400')} aria-label="Ask mode"><Sparkles size={14} /><span className="hidden sm:inline">Ask</span></button>
          </div>
          <input value={q} onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)}
            onKeyDown={(e) => { if (e.key === 'Enter' && mode === 'ask') ask(); if (e.key === 'Escape') setOpen(false); }}
            placeholder={mode === 'search' ? 'Search a locality, project, landmark or RERA no.' : 'Ask the map — e.g. “3 BHK under ₹1 crore near metro”'}
            className="h-9 min-w-0 flex-1 bg-transparent px-2 text-[13.5px] text-white placeholder:text-ink-500 focus:outline-none" data-testid="search-input" />
          {loading ? <Loader2 size={16} className="mr-2 animate-spin text-cyan-300" /> : mode === 'ask' && <button onClick={() => ask()} className="mr-1 grid h-8 w-8 place-items-center rounded text-cyan-300 hover:bg-white/10" aria-label="Ask"><CornerDownLeft size={15} /></button>}
        </Glass>

        {open && mode === 'search' && res && (
          <Glass className="absolute mt-1.5 max-h-[70vh] w-full overflow-y-auto p-1.5">
            {res.groups.length === 0 && <div className="px-3 py-4 text-sm text-ink-400">No matches for “{res.query}”.</div>}
            {res.groups.map((g: any) => (
              <div key={g.type} className="mb-1">
                <div className="px-2.5 pb-1 pt-2 text-2xs font-semibold uppercase tracking-[0.14em] text-ink-500">{g.label}</div>
                {g.items.map((it: any) => (
                  <button key={g.type + it.id} onClick={() => pick(g.type, it)} className="flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left hover:bg-white/[0.06]">
                    <span className="min-w-0"><span className="block truncate text-[13px] text-white">{it.title}</span><span className="block truncate text-2xs capitalize text-ink-400">{it.subtitle}</span></span>
                    {it.is_demo && <DemoBadge />}
                  </button>))}
              </div>))}
          </Glass>
        )}

        {open && mode === 'ask' && (
          <Glass className="absolute mt-1.5 w-full p-3">
            {!ans && <div>
              <div className="mb-2 text-2xs uppercase tracking-[0.14em] text-ink-500">Try</div>
              <div className="flex flex-wrap gap-1.5">{EXAMPLES.map((e) => <button key={e} onClick={() => ask(e)} className="rounded-full border border-white/10 px-2.5 py-1 text-xs text-ink-200 hover:border-cyan-400/40 hover:text-white">{e}</button>)}</div>
              <p className="mt-3 text-2xs leading-relaxed text-ink-500">Requests are converted into validated structured filters and answered only from records in the platform database. No prices, statuses or returns are generated.</p>
            </div>}
            {ans && <div className="space-y-2">
              {ans.answer?.map((a: string, i: number) => <p key={i} className={cx('text-[13px] leading-relaxed', i === 0 ? 'text-white' : 'text-ink-300')}>{a}</p>)}
              {ans.parsed?.explanation?.length > 0 && <div className="flex flex-wrap gap-1">{ans.parsed.explanation.map((x: string) => <span key={x} className="rounded bg-cyan-400/10 px-1.5 py-0.5 font-mono text-2xs text-cyan-200">{x}</span>)}</div>}
              {ans.results?.length > 0 && <div className="max-h-56 overflow-y-auto rounded-md border border-white/[0.06]">
                {ans.results.slice(0, 30).map((f: any) => <button key={f.id} onClick={() => { select({ type: 'project', id: f.id }); setOpen(false); }} className="flex w-full items-center justify-between gap-2 border-b border-white/[0.04] px-2.5 py-1.5 text-left text-[12.5px] hover:bg-white/[0.05]">
                  <span className="truncate">{f.properties.name}</span><span className="flex shrink-0 items-center gap-1.5 text-2xs text-ink-400">{f.properties.locality}{f.properties.is_demo && <DemoBadge />}</span></button>)}
              </div>}
              {ans.land?.length > 0 && <div className="text-2xs text-ink-400">{ans.land.length} parcel(s) — open Land panel to view.</div>}
              {ans.sources?.length > 0 && <div className="text-2xs text-ink-500">Sources: {ans.sources.join(' · ')}</div>}
              <div className="flex gap-2 pt-1">
                {!ans.error && <Btn variant="primary" size="sm" onClick={applyAnswer}>{ans.compare ? 'Open comparison' : 'Apply to map'}</Btn>}
                <Btn variant="ghost" size="sm" onClick={() => setAns(null)}>New question</Btn>
              </div>
            </div>}
          </Glass>
        )}
      </div>

      <div className="pointer-events-auto ml-auto hidden items-center gap-2 md:flex">
        <Glass className="flex h-11 items-center gap-0.5 p-1">
          {(['dark', 'street', 'satellite'] as Basemap[]).map((b) => (
            <button key={b} onClick={() => set({ basemap: b })} className={cx('h-9 rounded-md px-3 text-xs capitalize', basemap === b ? 'bg-white/10 text-white' : 'text-ink-400 hover:text-white')} data-testid={`basemap-${b}`}>{b}</button>))}
        </Glass>
        {user && <Glass className="flex h-11 items-center gap-2 pl-3 pr-1">
          <User size={14} className="text-ink-400" /><span className="max-w-[140px] truncate text-xs text-ink-200">{user.email}</span>
          <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-2xs text-ink-300">{user.role.replace('_', ' ')}</span>
          <button title="Sign out" className="grid h-8 w-8 place-items-center rounded text-ink-400 hover:bg-white/10 hover:text-white" onClick={async () => { await api('/api/auth/logout', { method: 'POST' }); useAtlas.setState({ user: null }); }}><LogOut size={14} /></button>
        </Glass>}
      </div>
    </div>
  );
}
