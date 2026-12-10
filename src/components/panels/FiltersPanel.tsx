'use client';
import { useAtlas, useData } from '@/lib/store';
import { STATUS_STYLE, CATEGORY_STYLE, VERIFICATION } from '@/lib/shared/vocab';
import { activeFilterCount } from '@/lib/shared/filters';
import { Btn, Field, Input, Select, Toggle, SectionTitle, Callout, cx } from '../ui';

function Multi({ options, value = [], onChange }: { options: [string, string, string?][]; value?: string[]; onChange: (v: string[]) => void }) {
  return <div className="flex flex-wrap gap-1.5">{options.map(([k, label, color]) => {
    const on = value.includes(k);
    return <button key={k} onClick={() => onChange(on ? value.filter((x) => x !== k) : [...value, k])} className={cx('flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-colors', on ? 'border-emerald-400/50 bg-emerald-400/10 text-emerald-200' : 'border-white/10 text-ink-300 hover:border-white/20 hover:text-white')}>
      {color && <span className="h-2 w-2 rounded-full" style={{ background: color }} />}{label}</button>;
  })}</div>;
}
const numOrU = (v: string) => (v === '' ? undefined : Number(v));

export function FiltersPanel() {
  const { filters: f, setFilters, resetFilters } = useAtlas();
  const meta = useData((d) => d.meta);
  const n = activeFilterCount(f);
  return (
    <div className="space-y-1 pb-4" data-testid="filters-panel">
      <div className="flex items-center justify-between"><span className="text-[12.5px] text-ink-300">{n} active filter{n === 1 ? '' : 's'} · map & list update live</span><Btn size="sm" variant="ghost" onClick={resetFilters}>Reset</Btn></div>
      <SectionTitle>Text</SectionTitle>
      <Input placeholder="Name, developer, RERA number, locality" value={f.q ?? ''} onChange={(e) => setFilters({ q: e.target.value || undefined })} />
      <SectionTitle>Property type</SectionTitle>
      <Multi options={Object.entries(CATEGORY_STYLE).map(([k, v]) => [k, v.label, v.color ?? undefined])} value={f.categories} onChange={(v) => setFilters({ categories: v })} />
      <SectionTitle>Project status</SectionTitle>
      <Multi options={['completed', 'under_construction', 'upcoming', 'delayed', 'stalled', 'inactive', 'unknown'].map((k) => [k, STATUS_STYLE[k].label.split(' /')[0], STATUS_STYLE[k].color])} value={f.statuses} onChange={(v) => setFilters({ statuses: v })} />
      <SectionTitle>Configuration</SectionTitle>
      <Multi options={(meta?.configs ?? []).map((c: string) => [c, c])} value={f.configs} onChange={(v) => setFilters({ configs: v })} />
      <SectionTitle>Budget (lowest advertised unit price)</SectionTitle>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Min ₹"><Input type="number" inputMode="numeric" placeholder="e.g. 5000000" value={f.budgetMin ?? ''} onChange={(e) => setFilters({ budgetMin: numOrU(e.target.value) })} /></Field>
        <Field label="Max ₹"><Input type="number" inputMode="numeric" placeholder="e.g. 10000000" value={f.budgetMax ?? ''} onChange={(e) => setFilters({ budgetMax: numOrU(e.target.value) })} /></Field>
      </div>
      <SectionTitle>Asking rate (₹ / sq ft)</SectionTitle>
      <div className="grid grid-cols-2 gap-2">
        <Input type="number" placeholder="Min" value={f.rateMin ?? ''} onChange={(e) => setFilters({ rateMin: numOrU(e.target.value) })} />
        <Input type="number" placeholder="Max" value={f.rateMax ?? ''} onChange={(e) => setFilters({ rateMax: numOrU(e.target.value) })} />
      </div>
      <p className="text-2xs text-ink-500">Rates are quoted on different area bases (carpet vs super built-up). The rate filter matches the stated figure; it does not convert between bases.</p>
      <SectionTitle>Developer & locality</SectionTitle>
      <div className="grid grid-cols-1 gap-2">
        <Select value={f.developer ?? ''} onChange={(e) => setFilters({ developer: e.target.value || undefined })} aria-label="Developer"><option value="">Any developer</option>{meta?.developers.map((d: any) => <option key={d.slug} value={d.slug}>{d.name}</option>)}</Select>
        <Select value={f.locality ?? ''} onChange={(e) => setFilters({ locality: e.target.value || undefined })} aria-label="Locality"><option value="">Any locality</option>{meta?.localities.map((l: any) => <option key={l.slug} value={l.slug}>{l.name}</option>)}</Select>
      </div>
      <SectionTitle>Dates</SectionTitle>
      <div className="grid grid-cols-3 gap-2">
        <Field label="Launch from"><Input type="number" placeholder="2018" value={f.launchFrom ?? ''} onChange={(e) => setFilters({ launchFrom: numOrU(e.target.value) })} /></Field>
        <Field label="Launch to"><Input type="number" placeholder="2026" value={f.launchTo ?? ''} onChange={(e) => setFilters({ launchTo: numOrU(e.target.value) })} /></Field>
        <Field label="Possession by"><Input type="number" placeholder="2028" value={f.possessionTo ?? ''} onChange={(e) => setFilters({ possessionTo: numOrU(e.target.value) })} /></Field>
      </div>
      <SectionTitle>Connectivity (straight-line)</SectionTitle>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Metro station within km"><Input type="number" step="0.5" placeholder="1" value={f.metroKm ?? ''} onChange={(e) => setFilters({ metroKm: numOrU(e.target.value) })} /></Field>
        <Field label="Major road within km"><Input type="number" step="0.5" placeholder="1" value={f.roadKm ?? ''} onChange={(e) => setFilters({ roadKm: numOrU(e.target.value) })} /></Field>
      </div>
      <SectionTitle>Inventory & data quality</SectionTitle>
      <Field label="Min. available units (latest observation)"><Input type="number" value={f.minAvailable ?? ''} onChange={(e) => setFilters({ minAvailable: numOrU(e.target.value) })} /></Field>
      <div className="pt-2"><Multi options={Object.entries(VERIFICATION).map(([k, v]) => [k, v.short, v.color])} value={f.verification} onChange={(v) => setFilters({ verification: v })} /></div>
      <Field label="Updated within last N days"><Input type="number" value={f.updatedSinceDays ?? ''} onChange={(e) => setFilters({ updatedSinceDays: numOrU(e.target.value) })} /></Field>
      <Toggle on={!!f.reraOnly} onChange={(v) => setFilters({ reraOnly: v || undefined })} label="Has a RERA number on record" />
      <Toggle on={f.includeDemo !== false} onChange={(v) => setFilters({ includeDemo: v })} label="Include demo records" />
      <div className="pt-2"><Callout>Land filters (area, land use, listing status) live in the Land panel.</Callout></div>
    </div>
  );
}
