'use client';
import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useAtlas } from '@/lib/store';
import { api } from '@/lib/fetcher';
import { Btn, Input, SectionTitle, Callout } from '../ui';

export function SavedPanel() {
  const { user, select } = useAtlas();
  const [items, setItems] = useState<any[]>([]); const [views, setViews] = useState<any[]>([]); const [name, setName] = useState('');
  const load = () => { if (!user) return; api('/api/saved').then(setItems).catch(() => {}); api('/api/views').then(setViews).catch(() => {}); };
  useEffect(load, [user]);
  if (!user) return <div className="space-y-3"><Callout>Sign in to keep a private shortlist of projects, land parcels and localities, and to save map views.</Callout><div className="flex gap-2"><a href="/login" className="inline-flex h-8 items-center rounded-md bg-emerald-500 px-3 text-[13px] font-medium text-ink-950">Sign in</a><a href="/login?register=1" className="inline-flex h-8 items-center rounded-md border border-white/10 px-3 text-[13px]">Create account</a></div></div>;
  return (
    <div className="space-y-2 pb-4" data-testid="saved-panel">
      <SectionTitle>Private shortlist ({items.length})</SectionTitle>
      {items.length === 0 && <p className="text-[12.5px] text-ink-400">Use “Save” on a project, parcel or locality.</p>}
      {items.map((i) => <div key={i.id} className="flex items-center justify-between gap-2 rounded-md px-2 py-1.5 hover:bg-white/[0.03]">
        <button className="min-w-0 text-left" onClick={() => select({ type: i.subject_type === 'land_parcel' ? 'land' : i.subject_type, id: i.subject_id })}><div className="truncate text-[13px] text-white">{i.title ?? i.subject_id}</div><div className="text-2xs capitalize text-ink-400">{i.subject_type.replace('_', ' ')}</div></button>
        <button className="text-ink-500 hover:text-red-300" aria-label="Remove" onClick={async () => { await api(`/api/saved?subject_type=${i.subject_type}&subject_id=${i.subject_id}`, { method: 'DELETE' }); load(); }}><Trash2 size={13} /></button></div>)}
      <SectionTitle>Saved map views</SectionTitle>
      <div className="flex gap-2"><Input placeholder="Name this view" value={name} onChange={(e) => setName(e.target.value)} /><Btn size="sm" variant="primary" disabled={!name} onClick={async () => { await api('/api/views', { method: 'POST', body: JSON.stringify({ name, state: { url: window.location.search } }) }); setName(''); load(); }}>Save</Btn></div>
      {views.map((v) => <a key={v.id} href={`/${v.state.url}`} className="block rounded-md px-2 py-1.5 text-[13px] text-cyan-200 hover:bg-white/[0.03]">{v.name}<span className="ml-2 text-2xs text-ink-500">{new Date(v.created_at).toLocaleDateString('en-IN')}</span></a>)}
    </div>
  );
}
