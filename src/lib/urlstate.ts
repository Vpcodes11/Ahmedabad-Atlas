'use client';
import { useEffect, useRef } from 'react';
import { useAtlas, LAYER_DEFS, type LayerKey, type Basemap } from './store';
import { filtersToParams, paramsToFilters } from './shared/filters';

/** Restores state from the URL once, then mirrors map view, layers, filters and selection back into it. */
export function useUrlState() {
  const restored = useRef(false);
  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    const sp = new URLSearchParams(window.location.search);
    const patch: any = {};
    const v = sp.get('v')?.split(',').map(Number);
    if (v && v.length >= 3 && v.every(Number.isFinite)) patch.view = { lat: v[0], lon: v[1], zoom: v[2], pitch: v[3] ?? 0, bearing: v[4] ?? 0 };
    const b = sp.get('b'); if (b && ['dark', 'street', 'satellite'].includes(b)) patch.basemap = b as Basemap;
    if (sp.get('d') === '2') patch.is3D = false;
    const l = sp.get('l');
    if (l != null) {
      const on = new Set(l.split(','));
      patch.layers = Object.fromEntries(Object.keys(LAYER_DEFS).map((k) => [k, on.has(k)])) as Record<LayerKey, boolean>;
    }
    if (sp.get('h')) patch.heatmap = sp.get('h');
    if (sp.get('hb')) patch.heatmapBasis = sp.get('hb');
    const sel = sp.get('sel');
    if (sel) { const [type, ...rest] = sel.split(':'); patch.selection = { type, id: rest.join(':') }; }
    if (sp.get('cmp')) patch.compare = sp.get('cmp')!.split(',').map((x) => { const [type, id] = x.split(':'); return { type, id, name: '' }; }).slice(0, 4);
    if (sp.get('tl') === '1') patch.timelineOpen = true;
    patch.filters = paramsToFilters(sp);
    useAtlas.setState(patch);
  }, []);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const unsub = useAtlas.subscribe((s) => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        const sp = new URLSearchParams();
        const v = s.view;
        sp.set('v', [v.lat.toFixed(5), v.lon.toFixed(5), v.zoom.toFixed(2), Math.round(v.pitch), Math.round(v.bearing)].join(','));
        if (s.basemap !== 'dark') sp.set('b', s.basemap);
        if (!s.is3D) sp.set('d', '2');
        sp.set('l', (Object.keys(s.layers) as LayerKey[]).filter((k) => s.layers[k]).join(','));
        if (s.heatmap) sp.set('h', s.heatmap);
        if (s.heatmapBasis) sp.set('hb', s.heatmapBasis);
        if (s.selection && s.selection.type !== 'building' && s.selection.type !== 'stack') sp.set('sel', `${s.selection.type}:${s.selection.id}`);
        if (s.compare.length) sp.set('cmp', s.compare.map((c) => `${c.type}:${c.id}`).join(','));
        if (s.timelineOpen) sp.set('tl', '1');
        filtersToParams(s.filters, sp);
        const url = `${window.location.pathname}?${sp.toString()}`;
        if (url !== window.location.pathname + window.location.search) window.history.replaceState(null, '', url);
      }, 350);
    });
    return () => { unsub(); if (timer) clearTimeout(timer); };
  }, []);
}

export function shareUrl(extra?: Record<string, string>) {
  const u = new URL(window.location.href);
  if (extra) for (const [k, v] of Object.entries(extra)) u.searchParams.set(k, v);
  return u.toString();
}
