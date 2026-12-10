// One-off, policy-compliant geocoding of the coverage list via OSM Nominatim
// (<=1 req/s, identifying User-Agent, results cached to data/raw so seeding is reproducible offline).
// Licence: © OpenStreetMap contributors, ODbL 1.0.
import fs from 'node:fs';

const PLACES = [
  ['sg-highway', 'Sarkhej - Gandhinagar Highway, Ahmedabad', 'corridor'],
  ['sp-ring-road', 'Sardar Patel Ring Road, Ahmedabad', 'corridor'],
  ['bopal', 'Bopal, Ahmedabad', 'suburb'], ['south-bopal', 'South Bopal, Ahmedabad', 'suburb'],
  ['shela', 'Shela, Ahmedabad', 'suburb'], ['shilaj', 'Shilaj, Ahmedabad', 'suburb'],
  ['ambli', 'Ambli, Ahmedabad', 'suburb'], ['thaltej', 'Thaltej, Ahmedabad', 'suburb'],
  ['bodakdev', 'Bodakdev, Ahmedabad', 'suburb'], ['sindhu-bhavan-road', 'Sindhu Bhavan Road, Ahmedabad', 'corridor'],
  ['satellite', 'Satellite, Ahmedabad', 'suburb'], ['prahlad-nagar', 'Prahlad Nagar, Ahmedabad', 'suburb'],
  ['makarba', 'Makarba, Ahmedabad', 'suburb'], ['vastrapur', 'Vastrapur, Ahmedabad', 'suburb'],
  ['navrangpura', 'Navrangpura, Ahmedabad', 'suburb'], ['paldi', 'Paldi, Ahmedabad', 'suburb'],
  ['jodhpur', 'Jodhpur, Ahmedabad', 'suburb'], ['gota', 'Gota, Ahmedabad', 'suburb'],
  ['vaishnodevi-circle', 'Vaishno Devi Circle, Ahmedabad', 'landmark'], ['chandkheda', 'Chandkheda, Ahmedabad', 'suburb'],
  ['motera', 'Motera, Ahmedabad', 'suburb'], ['tragad', 'Tragad, Ahmedabad', 'suburb'],
  ['science-city', 'Science City, Ahmedabad', 'suburb'], ['sola', 'Sola, Ahmedabad', 'suburb'],
  ['zundal', 'Zundal, Ahmedabad', 'suburb'], ['adalaj', 'Adalaj, Gandhinagar', 'town'],
  ['jagatpur', 'Jagatpur, Ahmedabad', 'suburb'], ['naranpura', 'Naranpura, Ahmedabad', 'suburb'],
  ['sabarmati', 'Sabarmati, Ahmedabad', 'suburb'], ['maninagar', 'Maninagar, Ahmedabad', 'suburb'],
  ['nikol', 'Nikol, Ahmedabad', 'suburb'], ['naroda', 'Naroda, Ahmedabad', 'suburb'],
  ['vastral', 'Vastral, Ahmedabad', 'suburb'], ['odhav', 'Odhav, Ahmedabad', 'suburb'],
  ['vatva', 'Vatva, Ahmedabad', 'suburb'], ['aslali', 'Aslali, Ahmedabad', 'village'],
  ['sanand', 'Sanand, Gujarat', 'town'], ['godhavi', 'Godhavi, Gujarat', 'village'],
  ['ghuma', 'Ghuma, Ahmedabad', 'village'], ['kasindra', 'Kasindra, Gujarat', 'village'],
  ['shantipura', 'Shantipura, Ahmedabad', 'village'], ['dholera', 'Dholera, Gujarat', 'town'],
  ['gandhinagar', 'Gandhinagar, Gujarat', 'city'], ['gift-city', 'GIFT City, Gandhinagar', 'sez'],
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const out = {};
for (const [slug, q, kind] of PLACES) {
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&polygon_geojson=1&limit=3&countrycodes=in&q=${encodeURIComponent(q)}`;
  const res = await fetch(url, { headers: { 'User-Agent': 'AhmedabadAtlas/0.1 one-off seed geocoding (contact: project maintainer)' } });
  const json = res.ok ? await res.json() : [];
  out[slug] = { query: q, kind, retrieved_at: new Date().toISOString(), results: json };
  console.log(slug, res.status, json.length, json[0]?.display_name?.slice(0, 70), json[0]?.geojson?.type);
  await sleep(1200);
}
fs.mkdirSync('data/raw', { recursive: true });
fs.writeFileSync('data/raw/nominatim_localities.json', JSON.stringify(out));
