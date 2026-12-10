import { withDb } from '@/lib/db';
import { getSession } from '@/lib/auth';
export const metadata = { title: 'Developers — Ahmedabad Atlas' };
export default async function Developers() {
  const rows = await withDb(await getSession(), async (c) => (await c.query(`SELECT d.slug, d.name, d.is_demo, count(p.id) n, count(p.id) FILTER (WHERE p.status='completed') done
    FROM developers d LEFT JOIN projects p ON p.developer_id=d.id AND (p.visibility = 'public' OR app_is_staff()) GROUP BY d.id ORDER BY d.is_demo, d.name`)).rows);
  return <main className="min-h-screen bg-ink-950 px-4 py-10"><div className="mx-auto max-w-3xl"><a href="/" className="text-xs text-cyan-300">← Map</a>
    <h1 className="mt-3 text-3xl font-semibold text-white">Developer directory</h1><p className="mt-1 text-sm text-ink-400">Mapped records only. No reputational ratings.</p>
    <div className="mt-6 divide-y divide-white/[0.06]">{rows.map((r) => <a key={r.slug} href={`/developers/${r.slug}`} className="flex justify-between py-3 text-sm hover:text-cyan-300"><span>{r.name}{r.is_demo && <span className="ml-2 text-xs font-bold text-fuchsia-300">DEMO</span>}</span><span className="font-mono text-ink-400">{r.n} projects · {r.done} completed</span></a>)}</div>
  </div></main>;
}
