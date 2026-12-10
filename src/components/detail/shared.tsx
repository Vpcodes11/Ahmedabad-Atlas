'use client';
import { useState } from 'react';
import { Bookmark, BookmarkCheck, Share2, Check } from 'lucide-react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, AreaChart, Area, Legend } from 'recharts';
import { useAtlas } from '@/lib/store';
import { api } from '@/lib/fetcher';
import { num, inr } from '@/lib/shared/vocab';
import { Btn, SectionTitle } from '../ui';

export function SaveButton({ type, id }: { type: 'project' | 'land_parcel' | 'locality'; id: string }) {
  const user = useAtlas((s) => s.user);
  const [saved, setSaved] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  return <Btn size="sm" variant="outline" onClick={async () => {
    if (!user) { setMsg('Sign in to save'); setTimeout(() => setMsg(null), 2000); return; }
    if (saved) { await api(`/api/saved?subject_type=${type}&subject_id=${id}`, { method: 'DELETE' }); setSaved(false); }
    else { await api('/api/saved', { method: 'POST', body: JSON.stringify({ subject_type: type, subject_id: id }) }); setSaved(true); }
  }}>{saved ? <BookmarkCheck size={12} className="text-emerald-400" /> : <Bookmark size={12} />}{msg ?? (saved ? 'Saved' : 'Save')}</Btn>;
}

export function ShareButton({ param }: { param: string }) {
  const [ok, setOk] = useState(false);
  return <Btn size="sm" variant="outline" onClick={async () => {
    const u = new URL(window.location.href); u.searchParams.set('sel', param);
    try { await navigator.clipboard.writeText(u.toString()); } catch {}
    setOk(true); setTimeout(() => setOk(false), 1500);
  }}>{ok ? <Check size={12} className="text-emerald-400" /> : <Share2 size={12} />}{ok ? 'Copied' : 'Share'}</Btn>;
}

const PAL = ['#22d3ee', '#34d399', '#f59e0b', '#a78bfa', '#f472b6'];
const axis = { stroke: '#3a475b', fontSize: 10, tickLine: false } as const;
const tip = { contentStyle: { background: '#0b0f15', border: '1px solid rgba(255,255,255,.1)', borderRadius: 8, fontSize: 11 }, labelStyle: { color: '#b8c1cf' } };

/** Price series grouped by area basis — never merged across bases. */
export function PriceChart({ prices }: { prices: any[] }) {
  const ask = prices.filter((p) => p.price_kind === 'asking' && p.rate != null);
  if (!ask.length) return null;
  const bases = [...new Set(ask.map((p) => p.area_basis))];
  const byDate: Record<string, any> = {};
  for (const p of ask) { const k = String(p.observed_on).slice(0, 10); byDate[k] ??= { d: k }; byDate[k][p.area_basis] = Number(p.rate); }
  const data = Object.values(byDate).sort((a: any, b: any) => a.d.localeCompare(b.d));
  return <div className="h-40"><ResponsiveContainer><LineChart data={data} margin={{ left: -8, right: 8, top: 6 }}>
    <CartesianGrid stroke="rgba(255,255,255,.04)" vertical={false} />
    <XAxis dataKey="d" {...axis} tickFormatter={(v) => v.slice(0, 4)} /><YAxis {...axis} tickFormatter={(v) => `₹${Math.round(v / 1000)}k`} width={44} />
    <Tooltip {...tip} formatter={(v: any, n: any) => [`${inr(v, { compact: false })}/sq ft`, n === 'super_builtup' ? 'Super built-up' : n]} />
    {bases.map((b, i) => <Line key={b} dataKey={b} stroke={PAL[i]} strokeWidth={2} dot={{ r: 2 }} connectNulls />)}
    {bases.length > 1 && <Legend wrapperStyle={{ fontSize: 10 }} />}
  </LineChart></ResponsiveContainer></div>;
}

export function InventoryChart({ inv }: { inv: any[] }) {
  if (!inv.length) return null;
  const kinds = [...new Set(inv.map((i) => i.inventory_kind))];
  const data = inv.filter((i) => i.inventory_kind === kinds[0]).map((i) => ({ d: String(i.observed_on).slice(0, 10), booked: i.booked_units ?? i.sold_units, available: i.available_units }));
  return <div className="h-36"><ResponsiveContainer><AreaChart data={data} margin={{ left: -14, right: 8, top: 6 }}>
    <CartesianGrid stroke="rgba(255,255,255,.04)" vertical={false} />
    <XAxis dataKey="d" {...axis} tickFormatter={(v) => v.slice(0, 4)} /><YAxis {...axis} width={40} />
    <Tooltip {...tip} formatter={(v: any, n: any) => [num(v), n]} />
    <Area dataKey="booked" stackId="1" stroke="#34d399" fill="rgba(52,211,153,.25)" />
    <Area dataKey="available" stackId="1" stroke="#22d3ee" fill="rgba(34,211,238,.15)" />
  </AreaChart></ResponsiveContainer></div>;
}

export function Nearby({ n }: { n: any }) {
  if (!n) return null;
  const label: Record<string, string> = { school: 'Schools', university: 'Universities', hospital: 'Hospitals', clinic: 'Clinics', shopping: 'Malls', restaurant: 'Restaurants', hotel: 'Hotels', bank: 'Banks', workplace: 'Workplaces', park: 'Parks', sports: 'Sports', metro_station: 'Metro stations', railway_station: 'Rail stations', bus_station: 'Bus/BRTS stations' };
  const km = (m: number | null) => (m == null ? '—' : m < 1000 ? `${m} m` : `${(m / 1000).toFixed(1)} km`);
  return <>
    <SectionTitle>Connectivity (straight-line)</SectionTitle>
    <div className="grid grid-cols-2 gap-1.5 text-[12px]">
      <div className="rounded-md bg-white/[0.03] p-2"><div className="text-2xs text-ink-400">Nearest metro</div><div className="truncate text-white">{n.metro[0]?.name ?? '—'}</div><div className="font-mono text-cyan-300">{km(n.metro[0]?.meters)}</div></div>
      <div className="rounded-md bg-white/[0.03] p-2"><div className="text-2xs text-ink-400">Nearest rail station</div><div className="truncate text-white">{n.rail?.name ?? '—'}</div><div className="font-mono text-cyan-300">{km(n.rail?.meters)}</div></div>
      <div className="rounded-md bg-white/[0.03] p-2"><div className="text-2xs text-ink-400">Highway / ring road</div><div className="font-mono text-cyan-300">{km(n.majorRoadMeters)}</div></div>
      <div className="rounded-md bg-white/[0.03] p-2"><div className="text-2xs text-ink-400">Airport</div><div className="font-mono text-cyan-300">{km(n.airport?.meters)}</div></div>
    </div>
    {n.ward && <div className="mt-1.5 text-2xs text-ink-400">Inside AMC ward {n.ward.code} · {n.ward.name} (DataMeet polygons)</div>}
    <SectionTitle>Amenities within radius (OSM)</SectionTitle>
    <table className="w-full text-[12px]"><thead><tr className="text-2xs text-ink-500"><th className="text-left font-normal">Category</th><th className="font-normal">1 km</th><th className="font-normal">3 km</th><th className="font-normal">5 km</th><th className="font-normal">10 km</th><th className="text-right font-normal">Nearest</th></tr></thead>
      <tbody>{n.counts.map((c: any) => { const ne = n.nearest.find((x: any) => x.category === c.category); return <tr key={c.category} className="border-t border-white/[0.04]">
        <td className="py-1 text-ink-200">{label[c.category] ?? c.category}</td>{['r1', 'r3', 'r5', 'r10'].map((r) => <td key={r} className="text-center font-mono text-ink-100">{c[r]}</td>)}
        <td className="max-w-[110px] truncate text-right text-2xs text-ink-400" title={ne?.name}>{ne ? km(Number(ne.meters)) : ''}</td></tr>; })}</tbody></table>
    <p className="mt-1 text-2xs text-ink-500">Counts reflect what is mapped in OpenStreetMap. Driving distance and travel time need a licensed routing service (not configured).</p>
  </>;
}

export function Provenance({ rows }: { rows: { label: string; org?: string | null; url?: string | null; date?: string | null; v?: string | null }[] }) {
  return <div className="space-y-1">{rows.map((r, i) => <div key={i} className="flex items-start justify-between gap-2 border-b border-white/[0.04] py-1 text-[11.5px]">
    <span className="text-ink-300">{r.label}</span>
    <span className="text-right text-ink-400">{r.org ?? 'Unknown source'}{r.date ? ` · ${String(r.date).slice(0, 10)}` : ''}{r.url && <> · <a href={r.url} target="_blank" rel="noreferrer" className="text-cyan-300 hover:underline">link</a></>}</span>
  </div>)}</div>;
}
