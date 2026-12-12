'use client';
import { create } from 'zustand';
import { DEFAULT_FILTERS, type Filters } from './shared/filters';

export type Basemap = 'dark' | 'street' | 'satellite';
export type Selection = { type: 'project' | 'land' | 'locality' | 'developer' | 'building' | 'ward' | 'poi' | 'stack'; id: string; data?: any } | null;
export type Tab = 'explore' | 'filters' | 'layers' | 'analytics' | 'land' | 'localities' | 'developers' | 'saved' | 'about' | null;
export type Tool = 'none' | 'measure-line' | 'measure-area' | 'draw-parcel';

export const LAYER_DEFS = {
  projects: { label: 'Real estate projects', group: 'Real estate' },
  land: { label: 'Land parcels & listings', group: 'Real estate' },
  buildings: { label: '3D buildings (OSM)', group: 'City model' },
  localities: { label: 'Localities', group: 'Boundaries' },
  wards: { label: 'AMC wards (DataMeet)', group: 'Boundaries' },
  amcLimit: { label: 'AMC limits (derived)', group: 'Boundaries' },
  metro: { label: 'Metro lines & stations', group: 'Infrastructure' },
  rail: { label: 'Railway lines & stations', group: 'Infrastructure' },
  highways: { label: 'Highways & ring road', group: 'Infrastructure' },
  flyovers: { label: 'Flyovers & bridges', group: 'Infrastructure' },
  brts: { label: 'BRTS corridors', group: 'Infrastructure' },
  roadWorks: { label: 'Roads under construction', group: 'Infrastructure' },
  airport: { label: 'Airport', group: 'Infrastructure' },
  schools: { label: 'Schools & universities', group: 'Amenities (OSM)' },
  hospitals: { label: 'Hospitals & clinics', group: 'Amenities (OSM)' },
  shopping: { label: 'Malls, restaurants & hotels', group: 'Amenities (OSM)' },
  finance: { label: 'Banks & workplaces', group: 'Amenities (OSM)' },
  parks: { label: 'Parks & sports', group: 'Amenities (OSM)' },
  tpSchemes: { label: 'Town planning schemes', group: 'Planning (not yet loaded)' },
  dpZones: { label: 'Development plan zoning', group: 'Planning (not yet loaded)' },
  floodZones: { label: 'Flood-prone areas', group: 'Planning (not yet loaded)' },
  userOverlay: { label: 'My uploaded overlay', group: 'Custom' },
} as const;
export type LayerKey = keyof typeof LAYER_DEFS;

const DEFAULT_LAYERS: Record<LayerKey, boolean> = {
  projects: true, land: true, buildings: true, localities: true, wards: false, amcLimit: false, metro: true, rail: false, highways: false,
  flyovers: false, brts: false, roadWorks: false, airport: true, schools: false, hospitals: false, shopping: false, finance: false, parks: false,
  tpSchemes: false, dpZones: false, floodZones: false, userOverlay: true,
};

export interface ViewState { lon: number; lat: number; zoom: number; pitch: number; bearing: number }
export const INITIAL_VIEW: ViewState = { lon: 72.535, lat: 23.04, zoom: 11.6, pitch: 52, bearing: -14 };

interface AtlasState {
  view: ViewState;
  basemap: Basemap;
  is3D: boolean;
  terrain: boolean;
  layers: Record<LayerKey, boolean>;
  heatmap: string | null;
  heatmapBasis: string | null;
  filters: Filters;
  selection: Selection;
  tab: Tab;
  tool: Tool;
  compare: { type: 'project' | 'land'; id: string; name: string }[];
  compareOpen: boolean;
  localityCompare: string[];
  locCmpOpen: boolean;
  calcOpen: boolean;
  timelineOpen: boolean;
  radiusRings: boolean;
  floorMode: boolean;
  assistantOpen: boolean;
  welcomeOpen: boolean;
  bbox: [number, number, number, number] | null;
  flyTo: { lon: number; lat: number; zoom?: number; pitch?: number; bearing?: number; t: number } | null;
  fitBounds: { bounds: [number, number, number, number]; t: number } | null;
  userOverlay: any | null;
  user: { uid: number; email: string; name: string | null; role: string } | null;
  set: (p: Partial<AtlasState>) => void;
  setFilters: (p: Partial<Filters>) => void;
  resetFilters: () => void;
  toggleLayer: (k: LayerKey) => void;
  select: (s: Selection) => void;
  fly: (lon: number, lat: number, zoom?: number, extra?: Partial<ViewState>) => void;
  addCompare: (i: { type: 'project' | 'land'; id: string; name: string }) => void;
  removeCompare: (id: string) => void;
}

export const useAtlas = create<AtlasState>((set, get) => ({
  view: INITIAL_VIEW,
  basemap: 'dark', is3D: true, terrain: false,
  layers: DEFAULT_LAYERS, heatmap: null, heatmapBasis: null,
  filters: DEFAULT_FILTERS, selection: null, tab: null, tool: 'none', welcomeOpen: false,
  compare: [], compareOpen: false, localityCompare: [], locCmpOpen: false, calcOpen: false, timelineOpen: false,
  radiusRings: false, floorMode: false, assistantOpen: false, bbox: null, flyTo: null, fitBounds: null, userOverlay: null, user: null,
  set: (p) => set(p),
  setFilters: (p) => set({ filters: { ...get().filters, ...p } }),
  resetFilters: () => set({ filters: { includeDemo: get().filters.includeDemo } }),
  toggleLayer: (k) => set({ layers: { ...get().layers, [k]: !get().layers[k] } }),
  select: (s) => set({ selection: s }),
  fly: (lon, lat, zoom = 15.5, extra = {}) => set({ flyTo: { lon, lat, zoom, ...extra, t: Date.now() } }),
  addCompare: (i) => {
    const c = get().compare.filter((x) => x.id !== i.id);
    if (c.length >= 4) c.shift();
    set({ compare: [...c, i] });
  },
  removeCompare: (id) => set({ compare: get().compare.filter((x) => x.id !== id) }),
}));

// ---- Fetched data shared between map and panels
interface DataState {
  projects: { type: 'FeatureCollection'; features: any[]; meta?: any };
  projectsLoading: boolean;
  land: { type: 'FeatureCollection'; features: any[] };
  meta: any | null;
  heat: any | null;
  drawResult: { kind: 'line' | 'area' | 'parcel'; coords: [number, number][]; done: boolean } | null;
  setD: (p: Partial<DataState>) => void;
}
export const useData = create<DataState>((set) => ({
  projects: { type: 'FeatureCollection', features: [] }, projectsLoading: false,
  land: { type: 'FeatureCollection', features: [] }, meta: null, heat: null, drawResult: null,
  setD: (p) => set(p),
}));
