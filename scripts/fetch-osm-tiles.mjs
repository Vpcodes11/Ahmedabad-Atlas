// Downloads OpenFreeMap (OpenMapTiles schema, OSM-derived, ODbL) z14 vector tiles for the
// Ahmedabad–Gandhinagar bbox into data/raw/tiles for offline decoding. ~500 tiles, paced politely.
import fs from 'node:fs';
const BBOX = [72.35, 22.85, 72.8, 23.3];
const Z = 14;
const lon2x = (lon) => Math.floor(((lon + 180) / 360) * 2 ** Z);
const lat2y = (lat) => Math.floor(((1 - Math.log(Math.tan((lat * Math.PI) / 180) + 1 / Math.cos((lat * Math.PI) / 180)) / Math.PI) / 2) * 2 ** Z);
const tj = await (await fetch('https://tiles.openfreemap.org/planet')).json();
const tpl = tj.tiles[0];
fs.mkdirSync('data/raw/tiles', { recursive: true });
fs.writeFileSync('data/raw/tiles/_tilejson_version.txt', tpl + '\n' + new Date().toISOString());
const jobs = [];
for (let x = lon2x(BBOX[0]); x <= lon2x(BBOX[2]); x++)
  for (let y = lat2y(BBOX[3]); y <= lat2y(BBOX[1]); y++) jobs.push([x, y]);
console.log('tiles', jobs.length);
let done = 0;
async function worker() {
  while (jobs.length) {
    const [x, y] = jobs.shift();
    const f = `data/raw/tiles/${Z}_${x}_${y}.pbf`;
    if (fs.existsSync(f)) { done++; continue; }
    const r = await fetch(tpl.replace('{z}', Z).replace('{x}', x).replace('{y}', y), { headers: { 'User-Agent': 'AhmedabadAtlas/0.1 seed' } });
    if (r.ok) fs.writeFileSync(f, Buffer.from(await r.arrayBuffer()));
    else console.log('fail', x, y, r.status);
    done++;
    await new Promise((s) => setTimeout(s, 50));
  }
}
await Promise.all([worker(), worker(), worker(), worker()]);
console.log('done', done);
