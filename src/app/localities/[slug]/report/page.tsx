import { notFound } from 'next/navigation';
import { headers } from 'next/headers';
import { AREA_BASIS, JURISDICTION_LABEL, inr, num } from '@/lib/shared/vocab';
import PrintButton from './PrintButton';

export default async function Report({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const h = await headers(); const base = `${h.get('x-forwarded-proto') ?? 'http'}://${h.get('host')}`;
  const r = await fetch(`${base}/api/localities/${slug}`, { cache: 'no-store', headers: { cookie: h.get('cookie') ?? '' } });
  if (!r.ok) notFound();
  const d = await r.json(); const l = d.locality;
  const total = d.projects.reduce((a: number, x: any) => a + Number(x.n), 0);
  const demo = d.projects.filter((x: any) => x.is_demo).reduce((a: number, x: any) => a + Number(x.n), 0);
  return <main className="min-h-screen bg-white px-8 py-10 text-[13px] text-neutral-900"><div className="mx-auto max-w-3xl">
    <div className="flex items-start justify-between"><div><div className="text-xs uppercase tracking-widest text-neutral-500">Ahmedabad Atlas · Locality intelligence report</div><h1 className="mt-1 text-3xl font-semibold">{l.name}</h1>
      <p className="text-neutral-600">{JURISDICTION_LABEL[l.jurisdiction]} · generated {new Date().toLocaleDateString('en-IN')}</p></div><PrintButton /></div>
    <p className="mt-3 text-neutral-700">{l.jurisdiction_note}</p>
    <p className="mt-2 text-xs text-neutral-500">Analysis area: {d.analysisArea.kind === 'radius' ? `${d.analysisArea.meters / 1000} km radius around reference point` : `OSM boundary (${d.analysisArea.km2} km²)`}. Source: {l.source_org}, {l.source_license}.</p>
    {demo > 0 && <p className="mt-3 rounded border border-fuchsia-300 bg-fuchsia-50 p-2 text-xs">{demo} of {total} mapped projects are DEMO records with synthetic values.</p>}
    <h2 className="mt-6 border-b pb-1 font-semibold">Projects</h2>
    <table className="mt-2 w-full"><tbody>{d.projects.map((x: any, i: number) => <tr key={i} className="border-b"><td className="py-1 capitalize">{x.status.replace('_', ' ')} · {x.category}{x.is_demo ? ' (demo)' : ''}</td><td className="text-right">{x.n}</td><td className="text-right text-neutral-500">{num(x.available)} avail.</td></tr>)}</tbody></table>
    <h2 className="mt-6 border-b pb-1 font-semibold">Asking rates (₹/sq ft, latest per project)</h2>
    {d.rates.length ? <table className="mt-2 w-full"><tbody>{d.rates.map((x: any, i: number) => <tr key={i} className="border-b"><td className="py-1 capitalize">{x.segment} · {AREA_BASIS[x.area_basis]}</td><td className="text-right">median {inr(x.median, { compact: false })}</td><td className="text-right text-neutral-500">n={x.n}</td></tr>)}</tbody></table> : <p className="mt-2 text-neutral-500">Unavailable</p>}
    <p className="mt-2 text-neutral-600">Registered transaction rate: {d.transactions.available ? d.transactions.count : 'unavailable'}. Rental range: {d.rental?.n > 0 ? `${inr(d.rental.min)}–${inr(d.rental.max)}/month` : 'unavailable'}.</p>
    <h2 className="mt-6 border-b pb-1 font-semibold">Connectivity (straight-line)</h2>
    <p className="mt-2">Nearest metro: {d.nearby.metro[0] ? `${d.nearby.metro[0].name}, ${(d.nearby.metro[0].meters / 1000).toFixed(1)} km (status not independently verified)` : '—'}. Nearest rail: {d.nearby.rail ? `${d.nearby.rail.name}, ${(d.nearby.rail.meters / 1000).toFixed(1)} km` : '—'}. Airport: {d.nearby.airport ? `${(d.nearby.airport.meters / 1000).toFixed(1)} km` : '—'}.</p>
    <h2 className="mt-6 border-b pb-1 font-semibold">Amenities mapped in OSM (within analysis area)</h2>
    <p className="mt-2">{d.poiLists.map((g: any) => `${g.category.replace('_', ' ')}: ${g.total}`).join(' · ') || 'none'}</p>
    <p className="mt-8 text-xs text-neutral-500">Data: OpenStreetMap contributors (ODbL), DataMeet (CC BY-SA 2.5 IN), platform database. Values marked unavailable have no record; nothing is estimated unless stated.</p>
  </div></main>;
}
