'use client';
import type { StyleSpecification, LayerSpecification } from 'maplibre-gl';
import type { Basemap } from './store';

const BASE = process.env.NEXT_PUBLIC_VECTOR_STYLE_BASE || 'https://tiles.openfreemap.org/styles';
const SAT_URL = process.env.NEXT_PUBLIC_SATELLITE_URL || 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg';
const SAT_ATTR = process.env.NEXT_PUBLIC_SATELLITE_ATTRIBUTION || '<a href="https://s2maps.eu" target="_blank">Sentinel-2 cloudless 2016</a> by EOX IT Services GmbH (CC BY 4.0, contains modified Copernicus Sentinel data 2016)';

const cache = new Map<string, StyleSpecification>();
async function load(name: string): Promise<StyleSpecification> {
  if (!cache.has(name)) {
    const r = await fetch(`${BASE}/${name}`);
    if (!r.ok) throw new Error(`style ${name}: ${r.status}`);
    cache.set(name, await r.json());
  }
  return structuredClone(cache.get(name)!);
}

/** Recolours OpenFreeMap "dark" into the Atlas midnight/charcoal palette. */
function atlasDark(style: StyleSpecification): StyleSpecification {
  const set = (l: any, k: string, v: unknown) => { l.paint = { ...(l.paint ?? {}), [k]: v }; };
  style.layers = style.layers.filter((l) => l.id !== 'building').map((l: any) => {
    const id = l.id;
    if (l.paint && 'fill-pattern' in l.paint) { delete l.paint['fill-pattern']; }
    if (id === 'background') set(l, 'background-color', '#070a0f');
    else if (id === 'water') set(l, 'fill-color', '#0b1624');
    else if (id === 'waterway') set(l, 'line-color', '#10253a');
    else if (id === 'landuse_residential') { set(l, 'fill-color', '#0b0f15'); set(l, 'fill-opacity', 0.6); }
    else if (/park|wood/.test(id) && l.type === 'fill') { set(l, 'fill-color', '#0b1813'); set(l, 'fill-opacity', 0.9); }
    else if (/highway_motorway/.test(id) && l.type === 'line') set(l, 'line-color', id.includes('casing') ? '#0a0e14' : '#34425a');
    else if (/highway_major/.test(id) && l.type === 'line') set(l, 'line-color', id.includes('casing') ? '#0a0e14' : '#232d3b');
    else if (/highway_minor|highway_path/.test(id)) set(l, 'line-color', '#161d27');
    else if (/^railway/.test(id) && l.type === 'line') set(l, 'line-color', '#2b3646');
    else if (/aeroway/.test(id)) { if (l.type === 'line') set(l, 'line-color', '#1d2633'); else set(l, 'fill-color', '#111821'); }
    if (l.type === 'symbol') {
      set(l, 'text-color', /place_city|place_town/.test(id) ? '#dfe6ef' : /water/.test(id) ? '#3d6a8f' : '#7f8ea3');
      set(l, 'text-halo-color', '#06080c'); set(l, 'text-halo-width', 1.2);
    }
    return l;
  });
  return style;
}

export async function buildStyle(basemap: Basemap): Promise<StyleSpecification> {
  if (basemap === 'street') {
    const s = await load('liberty');
    s.layers = s.layers.filter((l) => !/^building/.test(l.id));
    return s;
  }
  if (basemap === 'satellite') {
    const s = await load('liberty');
    s.sources['satellite'] = { type: 'raster', tiles: [SAT_URL], tileSize: 256, maxzoom: 15, attribution: SAT_ATTR } as any;
    const keep = s.layers.filter((l) => l.type === 'symbol' || (l.type === 'line' && /highway|road|railway|bridge|tunnel|transit/.test(l.id)));
    s.layers = [
      { id: 'background', type: 'background', paint: { 'background-color': '#05070a' } } as LayerSpecification,
      { id: 'satellite', type: 'raster', source: 'satellite', paint: { 'raster-saturation': -0.15, 'raster-contrast': 0.08 } } as LayerSpecification,
      ...keep.map((l: any) => (l.type === 'line' ? { ...l, paint: { ...l.paint, 'line-opacity': 0.55 } } : l)),
    ];
    return s;
  }
  return atlasDark(await load('dark'));
}

export const TERRAIN_SOURCE = {
  type: 'raster-dem' as const,
  tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
  encoding: 'terrarium' as const, tileSize: 256, maxzoom: 14,
  attribution: 'Terrain: <a href="https://registry.opendata.aws/terrain-tiles/" target="_blank">Mapzen / AWS Terrain Tiles</a>',
};

export const OVERLAY_ATTRIBUTION = 'Wards: <a href="https://github.com/datameet/Municipal_Spatial_Data" target="_blank">DataMeet</a> (CC BY-SA 2.5 IN) · Localities: Nominatim/OSM (ODbL)';
