'use client';
import { useEffect, useState } from 'react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { api } from '@/lib/fetcher';
import { Input, Callout } from '../ui';

const fmt = (r: any) => (r.value != null ? Number(r.value).toLocaleString('en-IN') : `${r.value_min != null ? Number(r.value_min).toLocaleString('en-IN') : '…'}–${r.value_max != null ? Number(r.value_max).toLocaleString('en-IN') : '…'}`);

/** Published market statistics (city / micro-market as published). Never re-scaled to other geographies. */
export function MarketHistory() {
  const [data, setData] = useState<any>(null); const [q, setQ] = useState(''); const [open, setOpen] = useState<string | null>(null);
  useEffect(() => { api('/api/market').then(setData).catch(() => {}); }, []);
  if (!data) return null;
  const groups = data.groups.filter((g: any) => !q || g.key.toLowerCase().includes(q.toLowerCase()));
  return <div className="space-y-2" data-testid="market-history">
    <p className="text-2xs text-ink-400">{data.count} published statistics from research reports and press, each at the publisher’s own geography and definition.</p>
    <Input placeholder="Filter: e.g. launches, price, office, Shela" value={q} onChange={(e) => setQ(e.target.value)} />
    {groups.slice(0, 40).map((g: any) => {
      const series = g.rows.filter((r: any) => r.value != null && r.period_start).map((r: any) => ({ p: r.period, v: Number(r.value) }));
      const isOpen = open === g.key;
      return <div key={g.key} className="rounded-lg border border-white/[0.06] bg-white/[0.02]">
        <button onClick={() => setOpen(isOpen ? null : g.key)} className="flex w-full items-center justify-between gap-2 px-2.5 py-2 text-left">
          <span className="min-w-0"><span className="block truncate text-[12.5px] text-white">{g.metric}</span><span className="text-2xs text-ink-400">{g.geography} · {g.unit} · {g.rows.length} obs.</span></span>
          <span className="shrink-0 font-mono text-[12px] text-cyan-200">{fmt(g.rows.at(-1))}</span>
        </button>
        {isOpen && <div className="border-t border-white/[0.05] px-2.5 pb-2.5 pt-2">
          {series.length > 2 && <div className="h-28"><ResponsiveContainer><LineChart data={series} margin={{ left: -12, right: 6, top: 4 }}><CartesianGrid stroke="rgba(255,255,255,.04)" vertical={false} /><XAxis dataKey="p" stroke="#3a475b" fontSize={9} /><YAxis stroke="#3a475b" fontSize={9} width={46} /><Tooltip contentStyle={{ background: '#0b0f15', border: '1px solid #263244', fontSize: 11 }} /><Line dataKey="v" stroke="#22d3ee" dot={{ r: 2 }} /></LineChart></ResponsiveContainer></div>}
          <table className="w-full text-[11.5px]"><tbody>{g.rows.map((r: any) => <tr key={r.id} className="border-t border-white/[0.04]"><td className="py-1 text-ink-300">{r.period}</td><td className="text-right font-mono">{fmt(r)}</td>
            <td className="max-w-[120px] truncate pl-2 text-right">{r.source_url ? <a href={r.source_url} target="_blank" rel="noreferrer" className="text-cyan-300 hover:underline" title={r.definition ?? ''}>{r.publisher ?? r.source_name}</a> : r.publisher}</td></tr>)}</tbody></table>
          {g.rows[0].definition && <p className="mt-1 text-2xs text-ink-500">Definition (as published): {g.rows[0].definition}</p>}
        </div>}
      </div>;
    })}
    <Callout>Different publishers measure differently (carpet vs. saleable area, launches vs. sales). Compare figures only within one publisher’s series.</Callout>
  </div>;
}
