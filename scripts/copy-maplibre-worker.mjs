// MapLibre v6 ships its web worker as an ES module. Serve it from /public so the bundler doesn't need to resolve it.
import fs from 'node:fs';
fs.mkdirSync('public/maplibre', { recursive: true });
for (const f of ['maplibre-gl-worker.mjs', 'maplibre-gl-shared.mjs']) fs.copyFileSync(`node_modules/maplibre-gl/dist/${f}`, `public/maplibre/${f}`);
console.log('maplibre worker copied');
