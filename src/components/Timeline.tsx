'use client';
import { useEffect, useRef, useState } from 'react';
import { Play, Pause, X } from 'lucide-react';
import { useAtlas } from '@/lib/store';
import { api } from '@/lib/fetcher';
import { inr } from '@/lib/shared/vocab';
import { cx } from './ui';

export default function Timeline() {
  const { timelineOpen, filters, setFilters, set, tab } = useAtlas();
  const [rows, setRows] = useState<any[]>([]);
  const [playing, setPlaying] = useState(false);
  const timer = useRef<any>(null);
  const year = filters.year ?? new Date().getFullYear();
  useEffect(() => { if (timelineOpen) api(`/api/timeline${filters.includeDemo === false ? '?includeDemo=0' : ''}`).then(setRows).catch(() => {}); }, [timelineOpen, filters.includeDemo]);
  useEffect(() => { if (timelineOpen && filters.year == null) setFilters({ year: new Date().getFullYear() }); }, [timelineOpen]);
  useEffect(() => {
    if (!playing) { clearInterval(timer.current); return; }
    timer.current = setInterval(() => {
      const y = useAtlas.getState().filters.year ?? 2010;
      if (y >= (rows.at(-1)?.yr ?? 2029)) { setPlaying(false); return; }
      useAtlas.getState().setFilters({ year: y + 1 });
    }, 900);
    return () => clearInterval(timer.current);
  }, [playing, rows]);
  if (!timelineOpen) return null;
  const max = Math.max(1, ...rows.map((r) => r.launched + r.completed));
  const cur = rows.find((r) => r.yr === year);
  const totalObs = rows.reduce((a, r) => a + r.observations, 0);
  return (
    <div className={cx('no-print absolute bottom-3 z-20 rounded-xl border border-white/[0.07] bg-ink-900/90 px-4 py-3 shadow-xl backdrop-blur-xl', tab ? 'left-[434px]' : 'left-[66px]', 'right-[60px] max-md:inset-x-2 max-md:bottom-16')} data-testid="timeline">
      <div className="flex items-center gap-3">
        <button onClick={() => { if (!playing && year >= (rows.at(-1)?.yr ?? 2029)) setFilters({ year: 2010 }); setPlaying(!playing); }} className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-cyan-400 text-ink-950" aria-label="Play timeline">{playing ? <Pause size={14} /> : <Play size={14} />}</button>
        <div className="w-14 shrink-0 font-mono text-xl font-semibold text-white">{year}</div>
        <div className="min-w-0 flex-1">
          <div className="flex h-9 items-end gap-[3px]">
            {rows.map((r) => <button key={r.yr} onClick={() => setFilters({ year: r.yr })} title={`${r.yr}: ${r.launched} launched, ${r.completed} completed (mapped records)`} className="group flex h-full flex-1 flex-col justify-end">
              <span className={cx('w-full rounded-t-sm', r.yr <= year ? 'bg-cyan-400/80' : 'bg-white/10')} style={{ height: `${(r.launched / max) * 100}%`, minHeight: r.launched ? 2 : 0 }} />
              <span className={cx('w-full', r.yr <= year ? 'bg-emerald-400/80' : 'bg-white/5')} style={{ height: `${(r.completed / max) * 100}%` }} />
            </button>)}
          </div>
          <input type="range" min={rows[0]?.yr ?? 2010} max={rows.at(-1)?.yr ?? 2029} value={year} onChange={(e) => setFilters({ year: Number(e.target.value) })} className="w-full" aria-label="Year" />
        </div>
        <div className="hidden w-56 shrink-0 text-[11px] leading-relaxed text-ink-300 lg:block">
          <div><span className="inline-block h-2 w-2 rounded-sm bg-cyan-400" /> launched {cur?.launched ?? 0} · <span className="inline-block h-2 w-2 rounded-sm bg-emerald-400" /> completed {cur?.completed ?? 0}</div>
          <div>Median asking (carpet): <span className="font-mono">{cur?.median_carpet ? inr(cur.median_carpet, { compact: false }) + '/sq ft' : 'no data'}</span></div>
          <div className="text-ink-500">Map shows projects launched ≤ {year}. Based on {totalObs} recorded observations only; no snapshots are fabricated.</div>
        </div>
        <button onClick={() => { set({ timelineOpen: false }); setFilters({ year: undefined }); setPlaying(false); }} className="self-start text-ink-400 hover:text-white" aria-label="Close timeline"><X size={15} /></button>
      </div>
    </div>
  );
}
