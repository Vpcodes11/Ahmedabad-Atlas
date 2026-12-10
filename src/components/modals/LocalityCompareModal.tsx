'use client';
import { useEffect, useState } from 'react';
import { Printer } from 'lucide-react';
import { useAtlas } from '@/lib/store';
import { api } from '@/lib/fetcher';
import { AREA_BASIS, JURISDICTION_LABEL, inr, num } from '@/lib/shared/vocab';
import { Modal, Btn, Spinner, Callout } from '../ui';

const sum = (rows: any[], pred: (r: any) => boolean) => rows.filter(pred).reduce((a, r) => a + Number(r.n), 0);
const ROWS: [string, (d: any) => any][] = [
  ['Jurisdiction', (d) => JURISDICTION_LABEL[d.locality.jurisdiction]],
  ['Analysis area', (d) => (d.analysisArea.kind === 'radius' ? `${d.analysisArea.meters / 1000} km radius` : `OSM boundary ${d.analysisArea.km2} km²`)],
  ['Mapped projects', (d) => sum(d.projects, () => true)], ['Active', (d) => sum(d.projects, (r) => ['under_construction', 'delayed', 'stalled'].includes(r.status))],
  ['Completed', (d) => sum(d.projects, (r) => r.status === 'completed')], ['Upcoming', (d) => sum(d.projects, (r) => r.status === 'upcoming')],
  ['Demo share of projects', (d) => { const t = sum(d.projects, () => true); return t ? `${Math.round((sum(d.projects, (r) => r.is_demo) / t) * 100)}%` : null; }],
  ['Available units', (d) => num(d.projects.reduce((a: number, r: any) => a + Number(r.available ?? 0), 0))],
  ['Residential median (carpet)', (d) => { const r = d.rates.find((x: any) => x.segment === 'residential' && x.area_basis === 'carpet'); return r && `${inr(r.median, { compact: false })} (n=${r.n})`; }],
  ['Residential median (super built-up)', (d) => { const r = d.rates.find((x: any) => x.segment === 'residential' && x.area_basis === 'super_builtup'); return r && `${inr(r.median, { compact: false })} (n=${r.n})`; }],
  ['Commercial median', (d) => { const r = d.rates.find((x: any) => x.segment === 'commercial'); return r && `${inr(r.median, { compact: false })} ${AREA_BASIS[r.area_basis]}`; }],
  ['Rental range', (d) => (d.rental?.n > 0 ? `${inr(d.rental.min)}–${inr(d.rental.max)}` : null)],
  ['Transaction rate', (d) => (d.transactions.available ? d.transactions.count : null)],
  ['Nearest metro', (d) => d.nearby.metro[0] && `${d.nearby.metro[0].name} · ${(d.nearby.metro[0].meters / 1000).toFixed(1)} km`],
  ['Schools in area', (d) => d.poiLists.filter((g: any) => ['school', 'university'].includes(g.category)).reduce((a: number, g: any) => a + Number(g.total), 0)],
  ['Hospitals in area', (d) => d.poiLists.filter((g: any) => ['hospital', 'clinic'].includes(g.category)).reduce((a: number, g: any) => a + Number(g.total), 0)],
  ['OSM buildings mapped', (d) => num(d.coverage.buildings)],
];

export default function LocalityCompareModal() {
  const { localityCompare, locCmpOpen, set } = useAtlas();
  const [data, setData] = useState<Record<string, any>>({});
  useEffect(() => { if (locCmpOpen) for (const s of localityCompare) if (!data[s]) api(`/api/localities/${s}`).then((d) => setData((x) => ({ ...x, [s]: d }))).catch(() => {}); }, [locCmpOpen, localityCompare]);
  return (
    <Modal open={locCmpOpen} onClose={() => set({ locCmpOpen: false })} title="Locality comparison" wide>
      <div className="no-print mb-3 flex gap-2"><Btn size="sm" variant="outline" onClick={() => window.print()}><Printer size={12} />Print report</Btn></div>
      <Callout>Each locality is analysed within its OSM boundary when available, otherwise within a 2 km radius of its reference point. Rates are grouped by area basis and never averaged across bases.</Callout>
      <div className="mt-3 overflow-x-auto" data-testid="locality-compare"><table className="print-table w-full min-w-[600px] text-[12.5px]">
        <thead><tr><th className="w-48" />{localityCompare.map((s) => <th key={s} className="border-b border-white/10 p-2 text-left text-white">{data[s]?.locality.name ?? s}</th>)}</tr></thead>
        <tbody>{ROWS.map(([l, f]) => <tr key={l} className="border-b border-white/[0.05]"><td className="p-2 text-ink-400">{l}</td>{localityCompare.map((s) => { const d = data[s]; const v = d ? f(d) : undefined; return <td key={s} className="p-2 font-mono">{!d ? <Spinner /> : v == null || v === '' ? <span className="font-sans italic text-ink-500">Unavailable</span> : v}</td>; })}</tr>)}</tbody>
      </table></div>
    </Modal>
  );
}
