'use client';
import { useEffect, useState } from 'react';
import { Printer, X, Download } from 'lucide-react';
import { useAtlas } from '@/lib/store';
import { api, download } from '@/lib/fetcher';
import { AREA_BASIS, STATUS_STYLE, VERIFICATION, inr, num, fmtDate } from '@/lib/shared/vocab';
import { Modal, Btn, DemoBadge, Callout, Spinner } from '../ui';

type Row = [string, (d: any) => any];
const PROJECT_ROWS: Row[] = [
  ['Developer', (d) => d.project.developer_name], ['Locality', (d) => d.project.locality_name], ['Status', (d) => STATUS_STYLE[d.project.status]?.label],
  ['Category', (d) => d.project.category], ['RERA no.', (d) => d.project.rera_number],
  ['Asking price range', (d) => { const a = last(d.prices, 'asking'); return a?.amount_min ? `${inr(a.amount_min)} – ${inr(a.amount_max)}` : null; }],
  ['Asking rate', (d) => { const a = last(d.prices, 'asking'); return a?.rate ? `${inr(a.rate, { compact: false })}/sq ft` : null; }],
  ['Rate area basis', (d) => { const a = last(d.prices, 'asking'); return a ? AREA_BASIS[a.area_basis] : null; }],
  ['Transaction price', (d) => (d.transactions.length ? `${d.transactions.length} records` : null)],
  ['Land area', (d) => d.project.land_area_sqm && `${num(d.project.land_area_sqm * 1.19599)} sq yd`],
  ['Total units', (d) => d.project.total_units && num(d.project.total_units)],
  ['Available units', (d) => d.inventory.at(-1)?.available_units != null ? `${num(d.inventory.at(-1).available_units)} (${d.inventory.at(-1).inventory_kind.replace(/_/g, ' ')})` : null],
  ['Configurations', (d) => d.project.configurations?.join(', ')], ['Amenities', (d) => d.project.amenities?.join(', ')],
  ['Completion', (d) => fmtDate(d.project.actual_completion ?? d.project.expected_completion)],
  ['Rental range', (d) => { const r = last(d.prices, 'rental'); return r ? `${inr(r.amount_min)} – ${inr(r.amount_max)}/mo` : null; }],
  ['Gross yield (indicative)', (d) => { const r = last(d.prices, 'rental'), a = last(d.prices, 'asking'); return r && a?.amount_min ? `${((((+r.amount_min + +r.amount_max) / 2) * 12) / ((+a.amount_min + +a.amount_max) / 2) * 100).toFixed(2)}%` : null; }],
  ['Asking-rate CAGR (same basis)', (d) => { const a = d.prices.filter((x: any) => x.price_kind === 'asking' && x.rate); if (a.length < 2 || a[0].area_basis !== a.at(-1).area_basis) return null; const y = (new Date(a.at(-1).observed_on).getTime() - new Date(a[0].observed_on).getTime()) / 3.156e10; return y > 0 ? `${((Math.pow(a.at(-1).rate / a[0].rate, 1 / y) - 1) * 100).toFixed(1)}% / yr` : null; }],
  ['Nearest metro', (d) => d.nearby.metro[0] && `${d.nearby.metro[0].name} · ${(d.nearby.metro[0].meters / 1000).toFixed(1)} km`],
  ['Highway / ring road', (d) => d.nearby.majorRoadMeters != null && `${(d.nearby.majorRoadMeters / 1000).toFixed(1)} km`],
  ['Schools ≤3 km', (d) => d.nearby.counts.filter((c: any) => ['school', 'university'].includes(c.category)).reduce((a: number, c: any) => a + Number(c.r3), 0)],
  ['Hospitals ≤3 km', (d) => d.nearby.counts.filter((c: any) => ['hospital', 'clinic'].includes(c.category)).reduce((a: number, c: any) => a + Number(c.r3), 0)],
  ['Verification', (d) => VERIFICATION[d.project.verification as keyof typeof VERIFICATION]?.label],
];
const LAND_ROWS: Row[] = [
  ['Locality', (d) => d.parcel.locality], ['Survey / FP', (d) => [d.parcel.survey_no, d.parcel.final_plot_no].filter(Boolean).join(' / ')],
  ['Area', (d) => `${num(d.parcel.area_sqm * 1.19599)} sq yd · ${num(d.parcel.area_sqm / 4046.86, 3)} acre`],
  ['Asking price', (d) => d.listings[0]?.asking_price && inr(d.listings[0].asking_price)],
  ['Rate', (d) => d.listings[0]?.rate && `${inr(d.listings[0].rate, { compact: false })}/${d.listings[0].rate_unit?.replace('per_', '')}`],
  ['Land use', (d) => d.parcel.land_use], ['Zoning', (d) => d.parcel.zoning], ['Road width', (d) => d.parcel.road_width_m && `${d.parcel.road_width_m} m`],
  ['Listing status', (d) => d.listings[0]?.status], ['Nearest metro', (d) => d.nearby.metro[0] && `${(d.nearby.metro[0].meters / 1000).toFixed(1)} km`],
  ['Verification', (d) => VERIFICATION[d.parcel.verification as keyof typeof VERIFICATION]?.label],
];
function last(prices: any[], kind: string) { return [...prices].reverse().find((p) => p.price_kind === kind); }

export default function CompareModal() {
  const { compare, compareOpen, set, removeCompare } = useAtlas();
  const [data, setData] = useState<Record<string, any>>({});
  useEffect(() => {
    if (!compareOpen) return;
    for (const c of compare) if (!data[c.id]) api(c.type === 'project' ? `/api/projects/${c.id}` : `/api/land/${c.id}`).then((d) => setData((x) => ({ ...x, [c.id]: d }))).catch(() => {});
  }, [compareOpen, compare]);
  const projects = compare.filter((c) => c.type === 'project'); const lands = compare.filter((c) => c.type === 'land');
  const table = (items: typeof compare, rows: Row[], kind: 'project' | 'land') => {
    const ds = items.map((c) => data[c.id]);
    const complete = (d: any) => d ? Math.round((rows.filter(([, f]) => { const v = f(d); return v != null && v !== '' && v !== '—'; }).length / rows.length) * 100) : 0;
    const bases = new Set(ds.filter(Boolean).map((d: any) => last(d.prices ?? [], 'asking')?.area_basis).filter(Boolean));
    return <div className="mb-6">
      {kind === 'project' && bases.size > 1 && <div className="mb-2"><Callout tone="warn">These projects quote asking rates on different area bases ({[...bases].map((b) => AREA_BASIS[b as string]).join(' vs ')}). Rates are not directly comparable without adjustment.</Callout></div>}
      <div className="overflow-x-auto"><table className="print-table w-full min-w-[640px] border-collapse text-[12.5px]">
        <thead><tr><th className="w-44" />{items.map((c, i) => <th key={c.id} className="border-b border-white/10 p-2 text-left align-bottom">
          <div className="flex items-start justify-between gap-2"><span className="font-semibold text-white">{ds[i]?.project?.name ?? (ds[i]?.parcel ? `Survey ${ds[i].parcel.survey_no ?? ''}` : c.name) ?? '…'}</span><button className="no-print text-ink-500 hover:text-white" onClick={() => removeCompare(c.id)} aria-label="Remove"><X size={13} /></button></div>
          {(ds[i]?.project?.is_demo || ds[i]?.parcel?.is_demo) && <DemoBadge className="mt-1" />}</th>)}</tr></thead>
        <tbody>
          {rows.map(([label, f]) => <tr key={label} className="border-b border-white/[0.05]"><td className="p-2 text-ink-400">{label}</td>{ds.map((d, i) => { const v = d ? f(d) : undefined; return <td key={i} className="p-2 font-mono text-ink-100">{d ? (v == null || v === '' ? <span className="font-sans italic text-ink-500">Unavailable</span> : v) : <Spinner />}</td>; })}</tr>)}
          <tr><td className="p-2 text-ink-400">Data completeness</td>{ds.map((d, i) => <td key={i} className="p-2"><div className="h-1.5 w-full rounded bg-white/10"><div className="h-1.5 rounded bg-emerald-400" style={{ width: `${complete(d)}%` }} /></div><span className="font-mono text-2xs">{complete(d)}%</span></td>)}</tr>
        </tbody></table></div></div>;
  };
  function csv() {
    const out: string[][] = [];
    for (const [items, rows] of [[projects, PROJECT_ROWS], [lands, LAND_ROWS]] as const) {
      if (!items.length) continue;
      out.push(['Field', ...items.map((c) => c.name || c.id)]);
      for (const [l, f] of rows) out.push([l, ...items.map((c) => (data[c.id] ? String(f(data[c.id]) ?? 'Unavailable') : ''))]);
    }
    download('comparison.csv', out.map((r) => r.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(',')).join('\n'), 'text/csv');
  }
  return (
    <Modal open={compareOpen} onClose={() => set({ compareOpen: false })} title={`Compare (${compare.length}/4)`} wide>
      <div className="mb-4 hidden print:block"><h1 className="text-xl font-bold">Ahmedabad Atlas — comparison report</h1><p className="text-xs">Generated {new Date().toLocaleString('en-IN')}. Values are source-attributed; “Unavailable” means no record. DEMO rows are synthetic.</p></div>
      {compare.length === 0 ? <p className="text-sm text-ink-300">Add projects or land parcels with “Compare” from the list or details panel (up to four).</p> : <>
        <div className="no-print mb-4 flex gap-2"><Btn size="sm" variant="outline" onClick={() => window.print()}><Printer size={12} />Print / PDF report</Btn><Btn size="sm" variant="outline" onClick={csv}><Download size={12} />CSV</Btn><Btn size="sm" variant="ghost" onClick={() => set({ compare: [] })}>Clear</Btn></div>
        {projects.length > 0 && table(projects, PROJECT_ROWS, 'project')}
        {lands.length > 0 && table(lands, LAND_ROWS, 'land')}
        <p className="text-2xs text-ink-500">Distances are straight-line. Yields and appreciation are derived from recorded observations and are not forecasts.</p>
      </>}
    </Modal>
  );
}
