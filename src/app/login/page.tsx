'use client';
import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { api } from '@/lib/fetcher';
import { Btn, Input, Field } from '@/components/ui';

function Login() {
  const sp = useSearchParams();
  const [reg, setReg] = useState(sp.get('register') === '1');
  const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [name, setName] = useState('');
  const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr(null); setBusy(true);
    try {
      const r = await api(reg ? '/api/auth/register' : '/api/auth/login', { method: 'POST', body: JSON.stringify(reg ? { email, password, name } : { email, password }) });
      const staff = ['super_admin', 'admin', 'data_editor', 'analyst'].includes(r.user.role);
      window.location.href = sp.get('next') ?? (staff ? '/admin' : '/');
    } catch (e: any) { setErr(e.body?.issues?.[0]?.message ?? e.message); } finally { setBusy(false); }
  }
  return (
    <main className="grid min-h-screen place-items-center bg-[radial-gradient(ellipse_at_top,#0f2a33_0%,#07090d_60%)] p-4">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-xl border border-white/[0.08] bg-ink-900/90 p-6 shadow-2xl">
        <div className="flex items-center gap-2"><span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-emerald-400 to-cyan-500 font-mono font-bold text-ink-950">A</span><div><div className="text-sm font-semibold text-white">Ahmedabad Atlas</div><div className="text-2xs text-ink-400">{reg ? 'Create an account' : 'Sign in'}</div></div></div>
        {reg && <Field label="Name"><Input value={name} onChange={(e) => setName(e.target.value)} /></Field>}
        <Field label="Email"><Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} data-testid="login-email" /></Field>
        <Field label="Password" hint={reg ? 'At least 10 characters' : undefined}><Input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} data-testid="login-password" /></Field>
        {err && <p className="text-xs text-red-300" data-testid="login-error">{err}</p>}
        <Btn variant="primary" className="w-full" disabled={busy} data-testid="login-submit">{busy ? 'Please wait…' : reg ? 'Create account' : 'Sign in'}</Btn>
        <div className="flex justify-between text-xs text-ink-400"><button type="button" onClick={() => setReg(!reg)} className="hover:text-white">{reg ? 'Have an account? Sign in' : 'New here? Create account'}</button><a href="/" className="hover:text-white">Back to map</a></div>
      </form>
    </main>
  );
}
export default function Page() { return <Suspense><Login /></Suspense>; }
