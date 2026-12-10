'use client';
import type { Map as MLMap } from 'maplibre-gl';
let current: MLMap | null = null;
export const setMap = (m: MLMap | null) => { current = m; };
export const getMap = () => current;
export function snapshotPNG(): string | null { return current ? current.getCanvas().toDataURL('image/png') : null; }
