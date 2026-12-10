import { notFound } from 'next/navigation';
import { withDb } from '@/lib/db';
import { getSession } from '@/lib/auth';
import { STATUS_STYLE } from '@/lib/shared/vocab';
export default async function Dev({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const r = await withDb(await getSession(), async (c) => {
    const d = (await c.query('SELECT * FROM developers WHERE slug=$1', [slug])).rows[0]; if (!d) return null;
    const ps = (await c.query(`SELECT p.slug, p.name, p.status, p.launch_date, l.name loc FROM projects p LEFT JOIN localities l ON l.id=p.locality_id WHERE developer_id=$1 AND (visibility = 'public' OR app_is_staff()) ORDER BY launch_date`, [d.id])).rows;
    return { d, ps };
  });
  if (!r) notFound();
  return <main className="min-h-screen bg-ink-950 px-4 py-10"><div className="mx-auto max-w-3xl"><a href="/developers" className="text-xs text-cyan-300">← Developers</a>
    <h1 className="mt-3 text-3xl font-semibold text-white">{r.d.name}</h1>{r.d.is_demo && <p className="mt-1 text-sm text-fuchsia-300">DEMO — fictional developer</p>}
    <p className="mt-2 text-sm text-ink-400">Website: {r.d.website ?? 'unavailable'} · Phone: {r.d.phone ?? 'unavailable'} · Email: {r.d.email ?? 'unavailable'}</p>
    <a href={`/?developer=${slug}`} className="mt-4 inline-flex h-9 items-center rounded-md bg-emerald-500 px-4 text-sm font-medium text-ink-950">View portfolio on map</a>
    <div className="mt-6 divide-y divide-white/[0.06]">{r.ps.map((p) => <a key={p.slug} href={`/projects/${p.slug}`} className="flex justify-between py-2.5 text-sm hover:text-cyan-300"><span>{p.name}</span><span style={{ color: STATUS_STYLE[p.status]?.color }}>{p.loc} · {p.status.replace('_', ' ')}</span></a>)}</div>
  </div></main>;
}
