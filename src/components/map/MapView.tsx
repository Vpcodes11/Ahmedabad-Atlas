'use client';
import { useEffect, useRef, useState } from 'react';
import type { Map as MLMap, GeoJSONSource, MapMouseEvent } from 'maplibre-gl';
import circle from '@turf/circle';
import { useAtlas, useData, type LayerKey } from '@/lib/store';
import { buildStyle, TERRAIN_SOURCE, OVERLAY_ATTRIBUTION } from '@/lib/mapstyle';
import { api } from '@/lib/fetcher';
import { filtersToParams } from '@/lib/shared/filters';
import { STATUS_STYLE } from '@/lib/shared/vocab';
import { setMap } from './mapRef';

const EMPTY = { type: 'FeatureCollection', features: [] } as any;
const FONT = ['Noto Sans Regular'];
const FONT_B = ['Noto Sans Bold'];

const POI_GROUPS: Record<string, string[]> = {
  schools: ['school', 'university'], hospitals: ['hospital', 'clinic'], shopping: ['shopping', 'restaurant', 'hotel'],
  finance: ['bank', 'workplace'], parks: ['park', 'sports'],
};
const POI_COLORS: Record<string, string> = { schools: '#a78bfa', hospitals: '#f472b6', shopping: '#fbbf24', finance: '#60a5fa', parks: '#4ade80' };

const GROUP_LAYERS: Record<string, string[]> = {
  projects: ['proj-cluster', 'proj-cluster-count', 'proj-point', 'proj-label'],
  land: ['land-fill', 'land-line', 'land-label'],
  localities: ['loc-bounds', 'loc-dot', 'loc-label'],
  wards: ['ward-fill', 'ward-line', 'ward-label'],
  amcLimit: ['amc-line'],
  metro: ['metro-glow', 'metro-line', 'metro-station', 'metro-label'],
  rail: ['rail-line', 'rail-station', 'rail-label'],
  highways: ['hwy-line'], flyovers: ['fly-line'], brts: ['brts-line'], roadWorks: ['works-line'],
  airport: ['airport-dot', 'airport-label'],
  userOverlay: ['user-fill', 'user-line', 'user-point'],
  ...Object.fromEntries(Object.keys(POI_GROUPS).map((k) => [k, [`poi-${k}`, `poi-${k}-label`]])),
};

export default function MapView() {
  const ref = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const data = useRef<Record<string, any>>({});
  const [styleTick, setStyleTick] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const s = useAtlas();
  const d = useData();

  // ---------------------------------------------------------------- init
  useEffect(() => {
    let disposed = false;
    (async () => {
      const ml = await import('maplibre-gl');
      try { ml.setWorkerUrl(new URL('/maplibre/maplibre-gl-worker.mjs', window.location.origin).toString()); } catch {}
      const st = useAtlas.getState();
      let style;
      try { style = await buildStyle(st.basemap); } catch (e: any) { setError(`Basemap could not be loaded (${e.message}). Check network access to the tile provider.`); return; }
      if (disposed || !ref.current) return;
      const map = new ml.Map({
        container: ref.current, style, center: [st.view.lon, st.view.lat], zoom: st.view.zoom, pitch: st.is3D ? st.view.pitch : 0, bearing: st.view.bearing,
        maxPitch: 78, minZoom: 7, maxBounds: [[71.0, 21.6], [74.2, 24.4]],
        attributionControl: { compact: true, customAttribution: OVERLAY_ATTRIBUTION },
        canvasContextAttributes: { preserveDrawingBuffer: true, antialias: true },
      } as any);
      mapRef.current = map; setMap(map);
      map.addControl(new ml.NavigationControl({ visualizePitch: true, showCompass: true }), 'bottom-right');
      map.addControl(new ml.GeolocateControl({ positionOptions: { enableHighAccuracy: true }, trackUserLocation: false, showUserLocation: true }), 'bottom-right');
      map.addControl(new ml.FullscreenControl(), 'bottom-right');
      map.addControl(new ml.ScaleControl({ unit: 'metric', maxWidth: 120 }), 'bottom-left');
      map.on('style.load', () => { addOverlays(map); setStyleTick((t) => t + 1); });
      map.on('moveend', () => {
        const c = map.getCenter(); const b = map.getBounds();
        useAtlas.setState({ view: { lon: c.lng, lat: c.lat, zoom: map.getZoom(), pitch: map.getPitch(), bearing: map.getBearing() }, bbox: [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()] });
      });
      map.on('load', () => {
        const { flyTo, fitBounds } = useAtlas.getState();
        if (flyTo && Date.now() - flyTo.t < 20000) map.flyTo({ center: [flyTo.lon, flyTo.lat], zoom: flyTo.zoom ?? 15.5, pitch: flyTo.pitch ?? 58, bearing: flyTo.bearing ?? map.getBearing(), duration: 1500 });
        else if (fitBounds && Date.now() - fitBounds.t < 20000) map.fitBounds([[fitBounds.bounds[0], fitBounds.bounds[1]], [fitBounds.bounds[2], fitBounds.bounds[3]]], { padding: 80, maxZoom: 15 });
        const b = map.getBounds(); useAtlas.setState({ bbox: [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()] }); });
      map.on('error', (e: any) => { if (e?.error?.status !== 404) console.warn('[map]', e?.error?.message ?? e); });
      wireInteractions(map);
      // static datasets
      const [infra, locs, wards, amc, pois] = await Promise.all([
        api('/api/infrastructure'), api('/api/localities'), api('/api/boundaries?kind=ward'), api('/api/boundaries?kind=municipal_limit'), api('/api/pois'),
      ]).catch((e) => { setError(`Data API unavailable: ${e.message}`); return [EMPTY, { points: EMPTY, boundaries: EMPTY }, EMPTY, EMPTY, EMPTY]; });
      Object.assign(data.current, { infra, locPoints: locs.points, locBounds: locs.boundaries, wards, amc, pois });
      pushData(map);
    })();
    return () => { disposed = true; mapRef.current?.remove(); mapRef.current = null; setMap(null); };
  }, []);

  // ---------------------------------------------------------------- basemap switch
  const firstStyle = useRef(true);
  useEffect(() => {
    if (firstStyle.current) { firstStyle.current = false; return; }
    const map = mapRef.current; if (!map) return;
    buildStyle(s.basemap).then((st) => map.setStyle(st, { diff: false })).catch((e) => setError(e.message));
  }, [s.basemap]);

  // ---------------------------------------------------------------- 2D/3D + terrain
  useEffect(() => {
    const map = mapRef.current; if (!map || !map.getLayer('bld-3d') && !map.getLayer('proj-point')) return;
    vis(map, 'bld-3d', s.layers.buildings && s.is3D); vis(map, 'bld-flat', s.layers.buildings && !s.is3D);
    vis(map, 'sel-towers', s.is3D && !s.floorMode); vis(map, 'sel-floors', s.is3D && s.floorMode);
    if (!s.is3D && map.getPitch() > 0) map.easeTo({ pitch: 0, bearing: 0, duration: 800 });
    if (s.is3D && map.getPitch() < 5) map.easeTo({ pitch: 55, duration: 900 });
    try {
      if (s.terrain && s.is3D) { if (!map.getSource('terrain')) map.addSource('terrain', TERRAIN_SOURCE as any); map.setTerrain({ source: 'terrain', exaggeration: 2.5 }); }
      else map.setTerrain(null);
    } catch {}
  }, [s.is3D, s.terrain, s.floorMode, s.layers.buildings, styleTick]);

  // ---------------------------------------------------------------- layer visibility
  useEffect(() => { const map = mapRef.current; if (map) applyVisibility(map); }, [s.layers, s.heatmap, s.radiusRings, styleTick]);

  // ---------------------------------------------------------------- projects (viewport query)
  const filterKey = JSON.stringify(s.filters);
  useEffect(() => {
    if (!s.bbox) return;
    const [w, so, e, n] = s.bbox; const dx = (e - w) * 0.35, dy = (n - so) * 0.35;
    const p = filtersToParams(s.filters); p.set('bbox', [w - dx, so - dy, e + dx, n + dy].map((v) => v.toFixed(5)).join(','));
    const ctl = new AbortController();
    const t = setTimeout(async () => {
      useData.getState().setD({ projectsLoading: true });
      try {
        const fc = await api(`/api/projects?${p}`, { signal: ctl.signal });
        useData.getState().setD({ projects: fc, projectsLoading: false });
      } catch (err: any) { if (err.name !== 'AbortError') useData.getState().setD({ projectsLoading: false }); }
    }, 180);
    return () => { clearTimeout(t); ctl.abort(); };
  }, [filterKey, s.bbox?.join(',')]);

  useEffect(() => {
    if (!s.bbox) return;
    const p = new URLSearchParams(); if (s.filters.includeDemo === false) p.set('includeDemo', '0');
    api(`/api/land?${p}`).then((fc) => useData.getState().setD({ land: fc })).catch(() => {});
  }, [s.filters.includeDemo, !!s.bbox]);

  useEffect(() => { data.current.projects = d.projects; data.current.land = d.land; data.current.heat = d.heat; const m = mapRef.current; if (m) pushData(m); }, [d.projects, d.land, d.heat, styleTick]);
  useEffect(() => { data.current.userOverlay = s.userOverlay; const m = mapRef.current; if (m) pushData(m); }, [s.userOverlay]);

  // ---------------------------------------------------------------- selection geometry
  useEffect(() => {
    const map = mapRef.current; if (!map) return;
    const sel = s.selection; const dd = sel?.data;
    const geo: Record<string, any> = { selFootprint: EMPTY, selTowers: EMPTY, selFloors: EMPTY, selPoint: EMPTY, rings: EMPTY, selBuilding: EMPTY };
    let center: [number, number] | null = null;
    if (sel?.type === 'project' && dd?.project) {
      const p = dd.project; center = [Number(p.lon), Number(p.lat)];
      if (p.footprint_geojson) geo.selFootprint = { type: 'FeatureCollection', features: [{ type: 'Feature', geometry: p.footprint_geojson, properties: {} }] };
      const color = (STATUS_STYLE[p.status] ?? STATUS_STYLE.unknown).color;
      geo.selTowers = { type: 'FeatureCollection', features: (dd.towers ?? []).filter((t: any) => t.geometry).map((t: any) => ({ type: 'Feature', geometry: t.geometry, properties: { h: Number(t.height_m ?? (t.floors ?? 4) * 3.2), color, name: t.name, id: t.id } })) };
      const floors: any[] = [];
      for (const t of dd.towers ?? []) {
        if (!t.geometry) continue;
        const n = t.floors ?? Math.round(Number(t.height_m ?? 12) / 3.2);
        for (let f = 0; f < n; f++) floors.push({ type: 'Feature', geometry: t.geometry, properties: { base: f * 3.2, top: f * 3.2 + 2.7, tower: t.name, towerId: t.id, level: f + 1, sel: dd.floor?.towerId === t.id && dd.floor?.level === f + 1 ? 1 : 0 } });
      }
      geo.selFloors = { type: 'FeatureCollection', features: floors };
    } else if (sel?.type === 'land' && dd?.parcel) {
      center = [Number(dd.parcel.lon), Number(dd.parcel.lat)];
      if (dd.parcel.geometry) geo.selFootprint = { type: 'FeatureCollection', features: [{ type: 'Feature', geometry: dd.parcel.geometry, properties: {} }] };
    } else if (sel?.type === 'locality' && dd?.locality) {
      center = [Number(dd.locality.lon), Number(dd.locality.lat)];
      if (dd.locality.boundary_geojson) geo.selFootprint = { type: 'FeatureCollection', features: [{ type: 'Feature', geometry: dd.locality.boundary_geojson, properties: {} }] };
      else if (dd.analysisArea?.kind === 'radius') geo.selFootprint = { type: 'FeatureCollection', features: [circle(center, dd.analysisArea.meters / 1000, { steps: 96, units: 'kilometers' })] };
    } else if (sel?.type === 'building' && dd?.geometry) {
      geo.selBuilding = { type: 'FeatureCollection', features: [{ type: 'Feature', geometry: dd.geometry, properties: { h: Number(dd.props?.render_height ?? 10), b: Number(dd.props?.render_min_height ?? 0) } }] };
    } else if (sel?.type === 'poi' && dd) center = [dd.lon, dd.lat];
    if (center) {
      geo.selPoint = { type: 'FeatureCollection', features: [{ type: 'Feature', geometry: { type: 'Point', coordinates: center }, properties: {} }] };
      geo.rings = { type: 'FeatureCollection', features: [1, 3, 5, 10].flatMap((km) => { const c = circle(center!, km, { steps: 128, units: 'kilometers' }); c.properties = { km, label: `${km} km` }; return [c]; }) };
    }
    Object.assign(data.current, geo);
    pushData(map);
  }, [s.selection, styleTick]);

  // ---------------------------------------------------------------- camera commands
  useEffect(() => {
    const map = mapRef.current; const f = s.flyTo; if (!map || !f) return;
    map.flyTo({ center: [f.lon, f.lat], zoom: f.zoom ?? 15.5, pitch: useAtlas.getState().is3D ? (f.pitch ?? 58) : 0, bearing: f.bearing ?? map.getBearing(), speed: 1.1, curve: 1.5, essential: true });
  }, [s.flyTo]);
  useEffect(() => {
    const map = mapRef.current; const f = s.fitBounds; if (!map || !f) return;
    map.fitBounds([[f.bounds[0], f.bounds[1]], [f.bounds[2], f.bounds[3]]], { padding: { top: 80, bottom: 80, left: 420, right: 460 }, duration: 1200, maxZoom: 15 });
  }, [s.fitBounds]);

  // ---------------------------------------------------------------- drawing tools
  useEffect(() => {
    const map = mapRef.current; if (!map) return;
    if (s.tool === 'none') { map.doubleClickZoom.enable(); map.getCanvas().style.cursor = ''; return; }
    map.doubleClickZoom.disable(); map.getCanvas().style.cursor = 'crosshair';
    useData.getState().setD({ drawResult: { kind: s.tool === 'measure-line' ? 'line' : s.tool === 'measure-area' ? 'area' : 'parcel', coords: [], done: false } });
  }, [s.tool]);
  useEffect(() => {
    const map = mapRef.current; if (!map) return;
    const r = d.drawResult;
    const feats: any[] = [];
    if (r?.coords.length) {
      feats.push(...r.coords.map((c) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: c }, properties: {} })));
      if (r.kind === 'line' && r.coords.length > 1) feats.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: r.coords }, properties: {} });
      if (r.kind !== 'line' && r.coords.length > 2) feats.push({ type: 'Feature', geometry: { type: 'Polygon', coordinates: [[...r.coords, r.coords[0]]] }, properties: {} });
      else if (r.kind !== 'line' && r.coords.length === 2) feats.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: r.coords }, properties: {} });
    }
    data.current.draw = { type: 'FeatureCollection', features: feats };
    pushData(map);
  }, [d.drawResult, styleTick]);

  // ---------------------------------------------------------------- helpers
  function pushData(map: MLMap) {
    if (!map.isStyleLoaded() && !map.getSource('projects')) return;
    const D = data.current;
    const setD = (id: string, v: any) => { const src = map.getSource(id) as GeoJSONSource | undefined; if (src && v) src.setData(v); };
    setD('projects', D.projects); setD('land', D.land); setD('infra', D.infra); setD('loc-points', D.locPoints); setD('loc-bounds', D.locBounds);
    setD('wards', D.wards); setD('amc', D.amc); setD('pois', D.pois); setD('heat', D.heat ?? EMPTY); setD('user-overlay', D.userOverlay ?? EMPTY);
    for (const k of ['selFootprint', 'selTowers', 'selFloors', 'selPoint', 'rings', 'selBuilding', 'draw']) setD(k, D[k] ?? EMPTY);
    if (D.heat?.meta && map.getLayer('heat')) {
      const lo = D.heat.meta.p10 ?? 0, hi = D.heat.meta.p90 > lo ? D.heat.meta.p90 : lo + 1;
      map.setPaintProperty('heat', 'heatmap-weight', ['interpolate', ['linear'], ['get', 'v'], lo, 0.05, hi, 1]);
      map.setPaintProperty('heat-points', 'circle-color', ['interpolate', ['linear'], ['get', 'v'], lo, '#0e7490', (lo + hi) / 2, '#a3e635', hi, '#f97316']);
    }
  }

  function addOverlays(map: MLMap) {
    const firstSymbol = map.getStyle().layers.find((l) => l.type === 'symbol')?.id;
    const src = (id: string, extra: any = {}) => { if (!map.getSource(id)) map.addSource(id, { type: 'geojson', data: EMPTY, ...extra }); };
    const add = (layer: any, before?: string) => { if (!map.getLayer(layer.id)) map.addLayer(layer, before); };
    const dark = useAtlas.getState().basemap !== 'street';
    ['infra', 'loc-points', 'loc-bounds', 'wards', 'amc', 'pois', 'land', 'heat', 'user-overlay', 'selFootprint', 'selTowers', 'selFloors', 'selPoint', 'rings', 'selBuilding', 'draw'].forEach((id) => src(id));
    src('projects', { cluster: true, clusterRadius: 46, clusterMaxZoom: 13, promoteId: 'id' });

    // 3D buildings from OSM (OpenMapTiles building layer)
    if (map.getSource('openmaptiles')) {
      add({ id: 'bld-flat', type: 'fill', source: 'openmaptiles', 'source-layer': 'building', minzoom: 13, paint: { 'fill-color': dark ? '#1a2230' : '#d6d0c6', 'fill-opacity': 0.9 } }, firstSymbol);
      add({ id: 'bld-3d', type: 'fill-extrusion', source: 'openmaptiles', 'source-layer': 'building', minzoom: 13,
        paint: {
          'fill-extrusion-color': dark
            ? ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 5], 0, '#18212d', 20, '#22324a', 50, '#2b4466', 100, '#3a6d8f']
            : ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 5], 0, '#e4ded4', 40, '#cfc8bc', 100, '#b9b2a6'],
          'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 13, 0, 14.2, ['coalesce', ['get', 'render_height'], 5]],
          'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0], 'fill-extrusion-opacity': 0.88, 'fill-extrusion-vertical-gradient': true,
        } }, firstSymbol);
    }
    // boundaries
    add({ id: 'amc-line', type: 'line', source: 'amc', paint: { 'line-color': '#e2e8f0', 'line-width': 1.6, 'line-dasharray': [3, 2], 'line-opacity': 0.55 } });
    add({ id: 'ward-fill', type: 'fill', source: 'wards', paint: { 'fill-color': '#22d3ee', 'fill-opacity': ['case', ['boolean', ['feature-state', 'hover'], false], 0.1, 0.015] } });
    add({ id: 'ward-line', type: 'line', source: 'wards', paint: { 'line-color': '#5eead4', 'line-width': 1, 'line-opacity': 0.55 } });
    add({ id: 'ward-label', type: 'symbol', source: 'wards', minzoom: 11.5, layout: { 'text-field': ['concat', ['get', 'code'], ' · ', ['get', 'name']], 'text-font': FONT, 'text-size': 10.5, 'text-transform': 'uppercase', 'text-letter-spacing': 0.06 }, paint: { 'text-color': '#5eead4', 'text-halo-color': '#05070a', 'text-halo-width': 1.2, 'text-opacity': 0.85 } });
    add({ id: 'loc-bounds', type: 'line', source: 'loc-bounds', paint: { 'line-color': '#94a3b8', 'line-width': 1, 'line-dasharray': [2, 2], 'line-opacity': 0.5 } });
    // infrastructure
    add({ id: 'hwy-line', type: 'line', source: 'infra', filter: ['==', ['get', 'kind'], 'highway'], layout: { 'line-cap': 'round' }, paint: { 'line-color': '#f59e0b', 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 1.2, 15, 4], 'line-opacity': 0.75 } });
    add({ id: 'fly-line', type: 'line', source: 'infra', filter: ['==', ['get', 'kind'], 'flyover'], layout: { 'line-cap': 'round' }, paint: { 'line-color': '#fb923c', 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 2, 16, 7], 'line-opacity': 0.95 } });
    add({ id: 'brts-line', type: 'line', source: 'infra', filter: ['==', ['get', 'kind'], 'brts_corridor'], paint: { 'line-color': '#f43f5e', 'line-width': 3, 'line-opacity': 0.85 } });
    add({ id: 'works-line', type: 'line', source: 'infra', filter: ['==', ['get', 'kind'], 'road_under_construction'], paint: { 'line-color': '#fde047', 'line-width': 3, 'line-dasharray': [1.5, 1.5] } });
    add({ id: 'rail-line', type: 'line', source: 'infra', filter: ['==', ['get', 'kind'], 'railway_line'], paint: { 'line-color': '#cbd5e1', 'line-width': 1.6, 'line-dasharray': [4, 3], 'line-opacity': 0.7 } });
    add({ id: 'metro-glow', type: 'line', source: 'infra', filter: ['==', ['get', 'kind'], 'metro_line'], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#22d3ee', 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 6, 16, 16], 'line-opacity': 0.16, 'line-blur': 4 } });
    add({ id: 'metro-line', type: 'line', source: 'infra', filter: ['==', ['get', 'kind'], 'metro_line'], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#22d3ee', 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 1.8, 16, 4.5] } });
    add({ id: 'land-fill', type: 'fill', source: 'land', paint: { 'fill-color': '#facc15', 'fill-opacity': ['case', ['get', 'is_demo'], 0.12, 0.28] } });
    add({ id: 'land-line', type: 'line', source: 'land', paint: { 'line-color': '#facc15', 'line-width': 1.6, 'line-dasharray': ['case', ['get', 'is_demo'], ['literal', [2, 1.5]], ['literal', [1, 0]]] } });
    add({ id: 'user-fill', type: 'fill', source: 'user-overlay', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': '#e879f9', 'fill-opacity': 0.18 } });
    add({ id: 'user-line', type: 'line', source: 'user-overlay', paint: { 'line-color': '#e879f9', 'line-width': 2 } });
    add({ id: 'user-point', type: 'circle', source: 'user-overlay', filter: ['==', ['geometry-type'], 'Point'], paint: { 'circle-color': '#e879f9', 'circle-radius': 5 } });
    // heatmap
    add({ id: 'heat', type: 'heatmap', source: 'heat', maxzoom: 15, layout: { visibility: 'none' }, paint: {
      'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 9, 18, 13, 60], 'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 9, 0.8, 14, 1.6],
      'heatmap-color': ['interpolate', ['linear'], ['heatmap-density'], 0, 'rgba(0,0,0,0)', 0.15, 'rgba(14,116,144,0.55)', 0.4, 'rgba(34,211,238,0.7)', 0.65, 'rgba(163,230,53,0.78)', 0.85, 'rgba(250,204,21,0.85)', 1, 'rgba(249,115,22,0.92)'],
      'heatmap-opacity': 0.8 } });
    add({ id: 'heat-points', type: 'circle', source: 'heat', minzoom: 12.5, layout: { visibility: 'none' }, paint: { 'circle-radius': 6, 'circle-color': '#22d3ee', 'circle-stroke-color': '#05070a', 'circle-stroke-width': 1, 'circle-opacity': ['case', ['get', 'demo'], 0.5, 0.95] } });
    // selection
    add({ id: 'sel-footprint-fill', type: 'fill', source: 'selFootprint', paint: { 'fill-color': '#22d3ee', 'fill-opacity': 0.12 } });
    add({ id: 'sel-footprint-line', type: 'line', source: 'selFootprint', paint: { 'line-color': '#67e8f9', 'line-width': 2.2 } });
    add({ id: 'sel-towers', type: 'fill-extrusion', source: 'selTowers', paint: { 'fill-extrusion-color': ['get', 'color'], 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-base': 0, 'fill-extrusion-opacity': 0.82 } });
    add({ id: 'sel-floors', type: 'fill-extrusion', source: 'selFloors', layout: { visibility: 'none' }, paint: { 'fill-extrusion-color': ['case', ['==', ['get', 'sel'], 1], '#facc15', '#67e8f9'], 'fill-extrusion-height': ['get', 'top'], 'fill-extrusion-base': ['get', 'base'], 'fill-extrusion-opacity': 0.42 } });
    add({ id: 'sel-building', type: 'fill-extrusion', source: 'selBuilding', paint: { 'fill-extrusion-color': '#22d3ee', 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-base': ['get', 'b'], 'fill-extrusion-opacity': 0.9 } });
    add({ id: 'rings-line', type: 'line', source: 'rings', layout: { visibility: 'none' }, paint: { 'line-color': '#e2e8f0', 'line-width': 1, 'line-dasharray': [2, 3], 'line-opacity': 0.6 } });
    add({ id: 'rings-label', type: 'symbol', source: 'rings', layout: { visibility: 'none', 'symbol-placement': 'line', 'text-field': ['get', 'label'], 'text-font': FONT, 'text-size': 11 }, paint: { 'text-color': '#e2e8f0', 'text-halo-color': '#05070a', 'text-halo-width': 1.5 } });
    // POIs
    for (const [k, cats] of Object.entries(POI_GROUPS)) {
      add({ id: `poi-${k}`, type: 'circle', source: 'pois', minzoom: 11.5, filter: ['in', ['get', 'category'], ['literal', cats]], paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 11, 2.2, 16, 5.5], 'circle-color': POI_COLORS[k], 'circle-stroke-color': '#05070a', 'circle-stroke-width': 1, 'circle-opacity': 0.9 } });
      add({ id: `poi-${k}-label`, type: 'symbol', source: 'pois', minzoom: 14.5, filter: ['in', ['get', 'category'], ['literal', cats]], layout: { 'text-field': ['get', 'name'], 'text-font': FONT, 'text-size': 10.5, 'text-offset': [0, 1.1], 'text-anchor': 'top', 'text-max-width': 9, 'text-optional': true }, paint: { 'text-color': POI_COLORS[k], 'text-halo-color': '#05070a', 'text-halo-width': 1.2 } });
    }
    add({ id: 'rail-station', type: 'circle', source: 'infra', minzoom: 10, filter: ['==', ['get', 'kind'], 'railway_station'], paint: { 'circle-radius': 4, 'circle-color': '#0b0f15', 'circle-stroke-color': '#cbd5e1', 'circle-stroke-width': 2 } });
    add({ id: 'rail-label', type: 'symbol', source: 'infra', minzoom: 12.5, filter: ['==', ['get', 'kind'], 'railway_station'], layout: { 'text-field': ['get', 'name'], 'text-font': FONT, 'text-size': 10.5, 'text-offset': [0, 1.2], 'text-anchor': 'top' }, paint: { 'text-color': '#cbd5e1', 'text-halo-color': '#05070a', 'text-halo-width': 1.2 } });
    add({ id: 'metro-station', type: 'circle', source: 'infra', filter: ['==', ['get', 'kind'], 'metro_station'], paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 2.5, 15, 6], 'circle-color': '#05070a', 'circle-stroke-color': '#22d3ee', 'circle-stroke-width': 2 } });
    add({ id: 'metro-label', type: 'symbol', source: 'infra', minzoom: 12.8, filter: ['==', ['get', 'kind'], 'metro_station'], layout: { 'text-field': ['get', 'name'], 'text-font': FONT, 'text-size': 11, 'text-offset': [0, 1.2], 'text-anchor': 'top', 'text-optional': true }, paint: { 'text-color': '#67e8f9', 'text-halo-color': '#05070a', 'text-halo-width': 1.4 } });
    add({ id: 'airport-dot', type: 'circle', source: 'infra', filter: ['==', ['get', 'kind'], 'airport'], paint: { 'circle-radius': 7, 'circle-color': '#05070a', 'circle-stroke-color': '#e2e8f0', 'circle-stroke-width': 2 } });
    add({ id: 'airport-label', type: 'symbol', source: 'infra', filter: ['==', ['get', 'kind'], 'airport'], layout: { 'text-field': '✈  SVPI Airport', 'text-font': FONT_B, 'text-size': 11.5, 'text-offset': [0, 1.4], 'text-anchor': 'top' }, paint: { 'text-color': '#e2e8f0', 'text-halo-color': '#05070a', 'text-halo-width': 1.5 } });
    // localities
    add({ id: 'loc-dot', type: 'circle', source: 'loc-points', minzoom: 9, filter: ['all', ['!=', ['get', 'kind'], 'corridor'], ['>', ['coalesce', ['get', 'projects'], 0], 0]], paint: { 'circle-radius': 2.5, 'circle-color': '#e2e8f0', 'circle-opacity': 0.75 } });
    add({ id: 'loc-label', type: 'symbol', source: 'loc-points', minzoom: 9.5, maxzoom: 16, filter: ['>', ['coalesce', ['get', 'projects'], 0], 0], layout: { 'text-field': ['get', 'name'], 'text-font': FONT_B, 'text-size': ['interpolate', ['linear'], ['zoom'], 10, 10.5, 14, 13], 'text-transform': 'uppercase', 'text-letter-spacing': 0.12, 'text-offset': [0, -1.1], 'text-anchor': 'bottom', 'text-optional': true }, paint: { 'text-color': '#e5ebf2', 'text-halo-color': '#05070a', 'text-halo-width': 1.6, 'text-opacity': 0.92 } });
    add({ id: 'land-label', type: 'symbol', source: 'land', minzoom: 13.5, layout: { 'text-field': ['case', ['get', 'is_demo'], ['concat', 'DEMO · ', ['coalesce', ['get', 'survey_no'], 'Parcel']], ['coalesce', ['get', 'survey_no'], 'Parcel']], 'text-font': FONT_B, 'text-size': 11 }, paint: { 'text-color': '#fde047', 'text-halo-color': '#05070a', 'text-halo-width': 1.5 } });
    // projects
    add({ id: 'proj-cluster', type: 'circle', source: 'projects', filter: ['has', 'point_count'], paint: {
      'circle-color': 'rgba(16,185,129,0.22)', 'circle-stroke-color': '#34d399', 'circle-stroke-width': 1.5,
      'circle-radius': ['step', ['get', 'point_count'], 15, 10, 19, 50, 25, 200, 32] } });
    add({ id: 'proj-cluster-count', type: 'symbol', source: 'projects', filter: ['has', 'point_count'], layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-font': FONT_B, 'text-size': 12, 'text-allow-overlap': true }, paint: { 'text-color': '#ecfdf5' } });
    add({ id: 'sel-point', type: 'circle', source: 'selPoint', paint: { 'circle-radius': 18, 'circle-color': 'rgba(34,211,238,0.12)', 'circle-stroke-color': '#67e8f9', 'circle-stroke-width': 1.5 } });
    add({ id: 'proj-point', type: 'circle', source: 'projects', filter: ['!', ['has', 'point_count']], paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, ['case', ['==', ['get', 'geo'], 'locality'], 3.5, 5], 16, ['case', ['==', ['get', 'geo'], 'locality'], 6, 9]],
      'circle-opacity': ['case', ['==', ['get', 'geo'], 'locality'], 0.6, 1],
      'circle-color': ['case', ['get', 'is_demo'], '#0b0f15', ['get', 'color']],
      'circle-stroke-color': ['case', ['get', 'is_demo'], ['get', 'color'], '#f8fafc'],
      'circle-stroke-width': ['case', ['get', 'is_demo'], 2.6, 1.6] } });
    add({ id: 'proj-label', type: 'symbol', source: 'projects', minzoom: 13.2, filter: ['!', ['has', 'point_count']], layout: { 'text-field': ['get', 'name'], 'text-font': FONT, 'text-size': 11, 'text-offset': [0, 1.3], 'text-anchor': 'top', 'text-max-width': 11, 'text-optional': true }, paint: { 'text-color': '#e2e8f0', 'text-halo-color': '#05070a', 'text-halo-width': 1.5 } });
    // drawing
    add({ id: 'draw-fill', type: 'fill', source: 'draw', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': '#facc15', 'fill-opacity': 0.15 } });
    add({ id: 'draw-line', type: 'line', source: 'draw', filter: ['!=', ['geometry-type'], 'Point'], paint: { 'line-color': '#facc15', 'line-width': 2.2, 'line-dasharray': [2, 1] } });
    add({ id: 'draw-pt', type: 'circle', source: 'draw', filter: ['==', ['geometry-type'], 'Point'], paint: { 'circle-radius': 4.5, 'circle-color': '#05070a', 'circle-stroke-color': '#facc15', 'circle-stroke-width': 2 } });
    pushData(map);
    applyVisibility(map);
    const st = useAtlas.getState();
    vis(map, 'bld-3d', st.layers.buildings && st.is3D); vis(map, 'bld-flat', st.layers.buildings && !st.is3D);
    vis(map, 'sel-floors', st.is3D && st.floorMode); vis(map, 'sel-towers', st.is3D && !st.floorMode);
  }

  function wireInteractions(map: MLMap) {
    const interactive = ['proj-point', 'proj-cluster', 'land-fill', 'metro-station', 'rail-station', 'loc-dot', 'loc-label', 'ward-fill', 'sel-floors', 'airport-dot', ...Object.keys(POI_GROUPS).map((k) => `poi-${k}`)];
    let hoverWard: number | string | null = null;
    const popupP = import('maplibre-gl').then((ml) => new ml.Popup({ closeButton: false, closeOnClick: false, offset: 12, className: 'atlas-popup', maxWidth: '280px' }));
    map.on('mousemove', async (e) => {
      if (useAtlas.getState().tool !== 'none') return;
      const layers = interactive.filter((l) => map.getLayer(l) && map.getLayoutProperty(l, 'visibility') !== 'none');
      const f = map.queryRenderedFeatures(e.point, { layers })[0];
      map.getCanvas().style.cursor = f ? 'pointer' : '';
      if (hoverWard != null) { map.setFeatureState({ source: 'wards', id: hoverWard }, { hover: false }); hoverWard = null; }
      if (f?.layer.id === 'ward-fill' && f.id != null) { hoverWard = f.id; map.setFeatureState({ source: 'wards', id: hoverWard }, { hover: true }); }
      const popup = await popupP;
      if (f && ['proj-point', 'metro-station', 'rail-station', 'land-fill', 'airport-dot'].concat(Object.keys(POI_GROUPS).map((k) => `poi-${k}`)).includes(f.layer.id)) {
        const p: any = f.properties;
        const html = f.layer.id === 'proj-point'
          ? `<div class="pp-t">${esc(p.name)}</div><div class="pp-s">${esc(p.locality ?? '')} · ${esc(String(p.status).replace('_', ' '))}${p.is_demo ? ' · <b>DEMO</b>' : ''}</div>`
          : f.layer.id === 'land-fill' ? `<div class="pp-t">${p.is_demo ? 'DEMO · ' : ''}Survey ${esc(p.survey_no ?? '—')}</div><div class="pp-s">${esc(p.locality ?? '')} · ${Math.round(p.area_sqm * 1.196).toLocaleString('en-IN')} sq yd</div>`
          : `<div class="pp-t">${esc(p.name ?? '')}</div><div class="pp-s">${esc(String(p.kind ?? p.category ?? '').replace(/_/g, ' '))}${p.status === 'unknown' ? ' · status not verified' : ''} · OSM</div>`;
        popup.setLngLat(e.lngLat).setHTML(html).addTo(map);
      } else popup.remove();
    });
    map.on('click', async (e: MapMouseEvent) => {
      const st = useAtlas.getState();
      if (st.tool !== 'none') {
        const r = useData.getState().drawResult;
        if (r && !r.done) useData.getState().setD({ drawResult: { ...r, coords: [...r.coords, [e.lngLat.lng, e.lngLat.lat]] } });
        return;
      }
      const layers = interactive.filter((l) => map.getLayer(l) && map.getLayoutProperty(l, 'visibility') !== 'none');
      const f = map.queryRenderedFeatures(e.point, { layers })[0];
      if (f) {
        const p: any = f.properties;
        if (f.layer.id === 'proj-cluster') {
          const src = map.getSource('projects') as GeoJSONSource;
          const z = await src.getClusterExpansionZoom(p.cluster_id);
          map.easeTo({ center: (f.geometry as any).coordinates, zoom: z + 0.3, duration: 700 });
          return;
        }
        if (f.layer.id === 'proj-point') {
          // several projects can share one position (area-level locations) — let the user pick
          const at = map.queryRenderedFeatures([[e.point.x - 6, e.point.y - 6], [e.point.x + 6, e.point.y + 6]], { layers: ['proj-point'] });
          const uniq = [...new Map(at.map((x: any) => [x.properties.id, x.properties])).values()];
          if (uniq.length > 1) return st.select({ type: 'stack', id: `${e.lngLat.lng.toFixed(5)},${e.lngLat.lat.toFixed(5)}`, data: { items: uniq } });
          return st.select({ type: 'project', id: p.id });
        }
        if (f.layer.id === 'land-fill') return st.select({ type: 'land', id: p.id });
        if (f.layer.id === 'loc-dot' || f.layer.id === 'loc-label') return st.select({ type: 'locality', id: p.slug });
        if (f.layer.id === 'sel-floors') {
          const sel = st.selection; if (sel?.data) st.select({ ...sel, data: { ...sel.data, floor: { towerId: p.towerId, tower: p.tower, level: p.level } } });
          return;
        }
        if (f.layer.id === 'ward-fill') return st.select({ type: 'ward', id: String(f.id), data: p });
        const [lon, lat] = (f.geometry as any).coordinates;
        return st.select({ type: 'poi', id: String(p.id ?? p.name), data: { ...p, lon, lat } });
      }
      // building pick
      if (map.getLayer('bld-3d')) {
        const b = map.queryRenderedFeatures(e.point, { layers: [st.is3D ? 'bld-3d' : 'bld-flat'] })[0];
        if (b) return st.select({ type: 'building', id: String(b.id ?? `${e.lngLat.lng.toFixed(5)},${e.lngLat.lat.toFixed(5)}`), data: { props: b.properties, geometry: b.geometry, lon: e.lngLat.lng, lat: e.lngLat.lat } });
      }
      if (st.selection && st.selection.type !== 'project' && st.selection.type !== 'land' && st.selection.type !== 'locality') st.select(null);
    });
    map.on('dblclick', () => {
      const r = useData.getState().drawResult;
      if (useAtlas.getState().tool !== 'none' && r) { useData.getState().setD({ drawResult: { ...r, done: true } }); useAtlas.setState({ tool: 'none' }); }
    });
  }

  return (
    <div className="absolute inset-0">
      <div ref={ref} className="absolute inset-0" data-testid="map" />
      {error && <div className="absolute left-1/2 top-24 z-30 -translate-x-1/2 rounded-md border border-red-500/40 bg-red-950/80 px-4 py-2 text-sm text-red-100">{error}</div>}
    </div>
  );
}

function applyVisibility(map: MLMap) {
  const s = useAtlas.getState();
  for (const [k, ids] of Object.entries(GROUP_LAYERS)) for (const id of ids) vis(map, id, !!s.layers[k as LayerKey]);
  vis(map, 'heat', !!s.heatmap); vis(map, 'heat-points', !!s.heatmap);
  vis(map, 'rings-line', s.radiusRings); vis(map, 'rings-label', s.radiusRings);
}
function vis(map: MLMap, id: string, on: boolean) { if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none'); }
function esc(s: string) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!); }
