'use client';
import clsx from 'clsx';
import type { ReactNode, ButtonHTMLAttributes, InputHTMLAttributes, SelectHTMLAttributes } from 'react';
import { VERIFICATION, type Verification } from '@/lib/shared/vocab';

export const cx = clsx;

export function Btn({ variant = 'ghost', size = 'md', className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'outline' | 'danger'; size?: 'sm' | 'md' }) {
  return <button {...p} className={cx('inline-flex items-center justify-center gap-1.5 rounded-md font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-400',
    size === 'sm' ? 'h-7 px-2.5 text-xs' : 'h-8 px-3 text-[13px]',
    variant === 'primary' && 'bg-emerald-500 text-ink-950 hover:bg-emerald-400',
    variant === 'ghost' && 'text-ink-200 hover:bg-white/[0.06] hover:text-white',
    variant === 'outline' && 'border border-white/10 text-ink-100 hover:border-white/20 hover:bg-white/[0.04]',
    variant === 'danger' && 'border border-red-500/30 text-red-300 hover:bg-red-500/10', className)} />;
}

export function IconBtn({ active, label, className, children, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean; label: string }) {
  return <button aria-label={label} title={label} {...p} className={cx('grid h-9 w-9 place-items-center rounded-md transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-400',
    active ? 'bg-cyan-400/15 text-cyan-300' : 'text-ink-300 hover:bg-white/[0.06] hover:text-white', className)}>{children}</button>;
}

export function Glass({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cx('rounded-xl border border-white/[0.07] bg-ink-900/85 shadow-[0_12px_40px_-12px_rgba(0,0,0,0.7)] backdrop-blur-xl', className)}>{children}</div>;
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return <div className="mb-2 mt-5 flex items-center justify-between first:mt-0"><h3 className="text-2xs font-semibold uppercase tracking-[0.14em] text-ink-400">{children}</h3>{right}</div>;
}

export function VerBadge({ v, compact }: { v?: string | null; compact?: boolean }) {
  const d = VERIFICATION[(v ?? 'unavailable') as Verification] ?? VERIFICATION.unavailable;
  return <span title={`Provenance: ${d.label}`} className="inline-flex items-center gap-1 rounded border px-1.5 py-px text-2xs font-medium" style={{ color: d.color, borderColor: d.color + '44', background: d.color + '12' }}>
    <span className="h-1.5 w-1.5 rounded-full" style={{ background: d.color }} />{compact ? d.short : d.label}</span>;
}
export function DemoBadge({ className }: { className?: string }) {
  return <span title="Synthetic demonstration record — not real data" className={cx('inline-flex items-center rounded border border-fuchsia-400/40 bg-fuchsia-400/10 px-1.5 py-px text-2xs font-bold tracking-wider text-fuchsia-300', className)}>DEMO</span>;
}
export function Chip({ color, children, className }: { color?: string; children: ReactNode; className?: string }) {
  return <span className={cx('inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-2xs text-ink-200', className)}>{color && <span className="h-2 w-2 rounded-full" style={{ background: color }} />}{children}</span>;
}

export function Unavailable({ children = 'Unavailable' }: { children?: ReactNode }) {
  return <span className="text-ink-500 italic">{children}</span>;
}

export function KV({ k, v, mono, hint }: { k: ReactNode; v: ReactNode; mono?: boolean; hint?: string }) {
  const empty = v == null || v === '' || v === '—';
  return <div className="flex items-baseline justify-between gap-3 border-b border-white/[0.04] py-1.5 text-[12.5px]" title={hint}>
    <span className="shrink-0 text-ink-400">{k}</span>
    <span className={cx('text-right text-ink-100', mono && 'font-mono tabular-nums')}>{empty ? <Unavailable /> : v}</span></div>;
}

export function Stat({ label, value, sub, accent }: { label: string; value: ReactNode; sub?: ReactNode; accent?: string }) {
  return <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2">
    <div className="text-2xs uppercase tracking-wider text-ink-400">{label}</div>
    <div className="mt-0.5 font-mono text-[17px] font-medium tabular-nums" style={{ color: accent ?? '#f1f5f9' }}>{value ?? <Unavailable>—</Unavailable>}</div>
    {sub && <div className="mt-0.5 text-2xs text-ink-400">{sub}</div>}</div>;
}

export function Toggle({ on, onChange, label, sub, disabled, color }: { on: boolean; onChange: (v: boolean) => void; label: ReactNode; sub?: ReactNode; disabled?: boolean; color?: string }) {
  return <label className={cx('flex cursor-pointer items-start gap-2.5 rounded-md px-2 py-1.5 hover:bg-white/[0.03]', disabled && 'cursor-not-allowed opacity-45')}>
    <button type="button" role="switch" aria-checked={on} disabled={disabled} onClick={() => onChange(!on)}
      className={cx('relative mt-0.5 h-4 w-7 shrink-0 rounded-full transition-colors', on ? 'bg-emerald-500' : 'bg-ink-600')}>
      <span className={cx('absolute top-0.5 h-3 w-3 rounded-full bg-white transition-all', on ? 'left-3.5' : 'left-0.5')} />
    </button>
    <span className="min-w-0 flex-1"><span className="flex items-center gap-1.5 text-[12.5px] text-ink-100">{color && <span className="h-2 w-2 shrink-0 rounded-sm" style={{ background: color }} />}{label}</span>{sub && <span className="block text-2xs leading-snug text-ink-400">{sub}</span>}</span>
  </label>;
}

export const inputCls = 'h-8 w-full rounded-md border border-white/10 bg-ink-950/60 px-2.5 text-[13px] text-ink-100 placeholder:text-ink-500 focus:border-cyan-400/60 focus:outline-none';
export function Input(p: InputHTMLAttributes<HTMLInputElement>) { return <input {...p} className={cx(inputCls, p.className)} />; }
export function Select({ className, children, ...p }: SelectHTMLAttributes<HTMLSelectElement>) { return <select {...p} className={cx(inputCls, 'pr-6', className)}>{children}</select>; }
export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return <label className="block"><span className="mb-1 block text-2xs font-medium uppercase tracking-wider text-ink-400">{label}</span>{children}{hint && <span className="mt-1 block text-2xs text-ink-500">{hint}</span>}</label>;
}

export function Callout({ tone = 'info', children }: { tone?: 'info' | 'warn' | 'demo'; children: ReactNode }) {
  return <div className={cx('rounded-md border px-2.5 py-2 text-[11.5px] leading-relaxed',
    tone === 'info' && 'border-cyan-400/20 bg-cyan-400/[0.06] text-cyan-100/90',
    tone === 'warn' && 'border-amber-400/25 bg-amber-400/[0.07] text-amber-100/90',
    tone === 'demo' && 'border-fuchsia-400/25 bg-fuchsia-400/[0.07] text-fuchsia-100/90')}>{children}</div>;
}

export function Spinner({ className }: { className?: string }) {
  return <span className={cx('inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/20 border-t-cyan-300', className)} />;
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; wide?: boolean }) {
  if (!open) return null;
  return <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-3 backdrop-blur-sm print:static print:block print:bg-white print:p-0" onClick={onClose}>
    <div className={cx('flex max-h-[92vh] w-full flex-col overflow-hidden rounded-xl border border-white/10 bg-ink-900 shadow-2xl print:max-h-none print:border-0 print:shadow-none', wide ? 'max-w-6xl' : 'max-w-2xl')} onClick={(e) => e.stopPropagation()}>
      <div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-3 print:hidden"><h2 className="text-[15px] font-semibold text-white">{title}</h2>
        <button onClick={onClose} className="rounded p-1 text-ink-300 hover:bg-white/10 hover:text-white" aria-label="Close">✕</button></div>
      <div className="overflow-auto p-5 print:overflow-visible">{children}</div>
    </div></div>;
}
