// Second pass: settlement-only lookups for names whose first result was a lake/road/venue.
import fs from 'node:fs';
const f = 'data/raw/nominatim_localities.json';
const d = JSON.parse(fs.readFileSync(f, 'utf8'));
const names = { bopal: 'Bopal', shela: 'Shela', ambli: 'Ambli', satellite: 'Satellite', 'prahlad-nagar': 'Prahlad Nagar', motera: 'Motera', jagatpur: 'Jagatpur', nikol: 'Nikol', odhav: 'Odhav', shantipura: 'Shantipura', 'science-city': 'Science City', zundal: 'Zundal' };
for (const [slug, n] of Object.entries(names)) {
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&polygon_geojson=1&limit=5&countrycodes=in&featureType=settlement&viewbox=72.3,23.35,72.8,22.85&bounded=1&q=${encodeURIComponent(n)}`;
  const r = await fetch(url, { headers: { 'User-Agent': 'AhmedabadAtlas/0.1 one-off seed geocoding' } });
  const j = r.ok ? await r.json() : [];
  d[slug].settlement_results = j;
  console.log(slug, j.map((x) => `${x.type}:${x.display_name.slice(0, 50)}:${x.geojson.type}`).join(' || '));
  await new Promise((s) => setTimeout(s, 1200));
}
fs.writeFileSync(f, JSON.stringify(d));
