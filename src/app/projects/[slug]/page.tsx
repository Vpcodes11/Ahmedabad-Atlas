import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { withDb } from '@/lib/db';
import { getSession } from '@/lib/auth';
import { STATUS_STYLE, AREA_BASIS, VERIFICATION, inr, num, fmtDate } from '@/lib/shared/vocab';

async function load(slug: string) {
  const session = await getSession();
  return withDb(session, async (c) => {
    const p = (await c.query(`SELECT p.*, ST_X(geom) lon, ST_Y(geom) lat, d.name developer_name, d.slug developer_slug, l.name locality_name, s.organization source_org
      FROM projects p LEFT JOIN developers d ON d.id=p.developer_id LEFT JOIN localities l ON l.id=p.locality_id LEFT JOIN data_sources s ON s.id=p.source_id
      WHERE (p.slug=$1 OR p.id::text=$1) AND (p.visibility = 'public' OR app_is_staff())`, [slug])).rows[0];
    if (!p) return null;
    const prices = (await c.query(`SELECT * FROM price_observations WHERE subject_type='project' AND subject_id=$1 ORDER BY observed_on DESC`, [p.id])).rows;
    const inv = (await c.query(`SELECT * FROM inventory_observations WHERE project_id=$1 ORDER BY observed_on DESC LIMIT 1`, [p.id])).rows[0];
    return { p, prices, inv };
  });
}
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const r = await load((await params).slug); return { title: r ? `${r.p.name} — Ahmedabad Atlas` : 'Not found' };
}
export default async function ProjectPage({ params }: { params: Promise<{ slug: string }> }) {
  const r = await load((await params).slug); if (!r) notFound();
  const { p, prices, inv } = r; const ask = prices.find((x) => x.price_kind === 'asking');
  const Row = ({ k, v }: { k: string; v: any }) => <tr className="border-b border-white/[0.06]"><td className="py-2 pr-4 text-ink-400">{k}</td><td className="py-2 text-ink-100">{v ?? <i className="text-ink-500">Unavailable</i>}</td></tr>;
  return (
    <main className="min-h-screen bg-ink-950 px-4 py-10 text-ink-100"><div className="mx-auto max-w-3xl">
      <a href="/" className="text-xs text-cyan-300">← Ahmedabad Atlas</a>
      <h1 className="mt-3 text-3xl font-semibold text-white">{p.name}</h1>
      <p className="mt-1 text-ink-300">{p.developer_name ?? 'Developer unavailable'} · {p.locality_name ?? '—'}</p>
      <div className="mt-3 flex flex-wrap gap-2 text-xs">
        <span className="rounded-full border border-white/10 px-2 py-0.5" style={{ color: STATUS_STYLE[p.status]?.color }}>{STATUS_STYLE[p.status]?.label}</span>
        <span className="rounded border border-white/10 px-2 py-0.5">{VERIFICATION[p.verification as keyof typeof VERIFICATION]?.label}</span>
        {p.is_demo && <span className="rounded border border-fuchsia-400/40 bg-fuchsia-400/10 px-2 py-0.5 font-bold text-fuchsia-300">DEMO — synthetic record, not a real project</span>}
      </div>
      <a href={`/?sel=project:${p.id}&v=${Number(p.lat).toFixed(5)},${Number(p.lon).toFixed(5)},16.3,60,-20`} className="mt-5 inline-flex h-9 items-center rounded-md bg-emerald-500 px-4 text-sm font-medium text-ink-950">Open in 3D map</a>
      <table className="mt-8 w-full text-sm"><tbody>
        <Row k="RERA number" v={p.rera_number} /><Row k="Category" v={p.category} /><Row k="Address" v={p.address} />
        <Row k="Launch" v={p.launch_date && fmtDate(p.launch_date)} /><Row k="Expected completion" v={p.expected_completion && fmtDate(p.expected_completion)} />
        <Row k="Towers / floors" v={p.towers_count != null ? `${p.towers_count} / ${p.floors_max}` : null} /><Row k="Total units" v={p.total_units && num(p.total_units)} />
        <Row k="Configurations" v={p.configurations?.join(', ')} /><Row k="Amenities" v={p.amenities?.join(', ')} />
        <Row k="Latest asking rate" v={ask?.rate && `${inr(ask.rate, { compact: false })}/sq ft (${AREA_BASIS[ask.area_basis]}, ${String(ask.observed_on).slice(0, 10)})`} />
        <Row k="Latest inventory" v={inv && `${num(inv.available_units)} of ${num(inv.total_units)} available (${inv.inventory_kind.replace(/_/g, ' ')}, ${String(inv.observed_on).slice(0, 10)})`} />
        <Row k="Website" v={p.website} /><Row k="Source" v={`${p.source_org ?? 'Unknown'}${p.source_url ? ` · ${p.source_url}` : ''}`} />
      </tbody></table>
      {p.description && <p className="mt-6 text-sm text-ink-300">{p.description}</p>}
    </div></main>
  );
}
