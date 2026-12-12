// Shared normalisation helpers for the ingestion pipeline.
import crypto from 'node:crypto';

export const SOURCE_PRIORITY = { regulator: 7, government: 7, developer: 6, official: 6, news: 4, research: 4, listing: 3, directory: 2, other: 1, user: 0 };
export const srcRank = (s) => SOURCE_PRIORITY[(s?.type || 'other').toLowerCase()] ?? 1;
export const hash = (s) => crypto.createHash('sha1').update(String(s)).digest('hex').slice(0, 16);

export function cleanStr(v) {
  if (v == null) return null;
  const s = String(v).replace(/\s+/g, ' ').trim();
  return s && !/^(null|n\/a|na|none|unknown|-|—)$/i.test(s) ? s : null;
}

const STOP = new Set(['the', 'by', 'at', 'in', 'ahmedabad', 'gandhinagar', 'gujarat', 'project', 'projects', 'residency', 'residences', 'apartments', 'apartment', 'flats', 'homes']);
export function normName(s) {
  return (cleanStr(s) || '').toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter((w) => w && !STOP.has(w)).join(' ');
}
const DEV_STOP = /\b(group|pvt|private|ltd|limited|llp|developers?|infrastructures?|infra|realty|real estate|realtors?|properties|property|builders?|construction|constructions|infracon|infraprojects|company|co|and|&|the|india|ahmedabad|corporation|corp|homes|estates?|spaces?|procon|nirman)\b/g;
export function normDev(s) {
  return (cleanStr(s) || '').toLowerCase().replace(/[.,()'’]/g, ' ').replace(DEV_STOP, ' ').replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}
/** Keeps the official display form (GujRERA numbers contain spaces and mixed case); only trims/collapses whitespace. */
export function normRera(s) {
  const r = cleanStr(s);
  if (!r) return null;
  const d = r.replace(/\s*\/\s*/g, '/').replace(/\s+/g, ' ').trim();
  return /^PR\/GJ\//i.test(d) ? d : null;
}
/** Comparison key for RERA numbers (case/space-insensitive). */
export const reraKey = (r) => (r ? r.toUpperCase().replace(/\s+/g, '') : null);

const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };
/** Returns { date: 'YYYY-MM-DD', precision: 'day'|'month'|'quarter'|'year', original } or null */
export function parseDate(v) {
  const s = cleanStr(v); if (!s) return null;
  let m;
  if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/)) && +m[2] >= 1 && +m[2] <= 12 && +m[3] >= 1 && +m[3] <= 31) return { date: `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`, precision: 'day', original: s };
  if ((m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/)) && +m[2] >= 1 && +m[2] <= 12 && +m[1] >= 1 && +m[1] <= 31) return { date: `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`, precision: 'day', original: s };
  if ((m = s.match(/^(?:FY\s*)?(\d{4})\s*[-–/]\s*(\d{2})$/i)) && Number(m[2]) === (Number(m[1]) + 1) % 100) return { date: `${m[1]}-04-01`, precision: 'year', original: s }; // Indian financial year
  if ((m = s.match(/^(\d{4})-(\d{1,2})$/)) && Number(m[2]) >= 1 && Number(m[2]) <= 12) return { date: `${m[1]}-${m[2].padStart(2, '0')}-01`, precision: 'month', original: s };
  if ((m = s.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*[\s,.'-]*(\d{4})\b/i))) return { date: `${m[2]}-${String(MONTHS[m[1].toLowerCase()]).padStart(2, '0')}-01`, precision: 'month', original: s };
  if ((m = s.match(/\bq([1-4])\s*[-']?\s*(\d{4})\b/i)) || (m = s.match(/\b(\d{4})\s*q([1-4])\b/i))) {
    const [q, y] = /^\d{4}$/.test(m[1]) ? [m[2], m[1]] : [m[1], m[2]];
    return { date: `${y}-${String((Number(q) - 1) * 3 + 1).padStart(2, '0')}-01`, precision: 'quarter', original: s };
  }
  if ((m = s.match(/\b(?:H|1H|2H)?([12])H?\s*(?:CY)?\s*(20\d{2})\b/i)) && /\bH[12]\b|\b[12]H\b/i.test(s)) return { date: `${m[2]}-${m[1] === '1' ? '01' : '07'}-01`, precision: 'half_year', original: s };
  if ((m = s.match(/\b(20\d{2}|19\d{2})\b/))) return { date: `${m[1]}-01-01`, precision: 'year', original: s };
  return null;
}

export function parseInr(v) {
  if (v == null || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) && v > 0 ? v : null;
  const s = String(v).toLowerCase().replace(/[₹,]|rs\.?|inr/g, ' ').trim();
  const m = s.match(/([\d.]+)\s*(cr|crore|crores|l|lac|lacs|lakh|lakhs|k)?\b/);
  if (!m) return null;
  const n = parseFloat(m[1]); if (!Number.isFinite(n)) return null;
  const u = m[2] || '';
  return /^cr/.test(u) ? n * 1e7 : /^l/.test(u) ? n * 1e5 : u === 'k' ? n * 1e3 : n;
}
export function parseNum(v) {
  if (v == null || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  const m = String(v).replace(/,/g, '').match(/-?\d+(\.\d+)?/);
  return m ? Number(m[0]) : null;
}
export function parseIntSafe(v) { const n = parseNum(v); return n != null && n >= 0 && n < 1e6 ? Math.round(n) : null; }

export function normConfigs(list) {
  const out = new Set();
  for (const raw of [].concat(list || [])) {
    const s = String(raw);
    const bhks = [...s.matchAll(/(\d(?:\.5)?)\s*(?:&|and|,|\/)?\s*(?=.*bhk)/gi)];
    const direct = [...s.matchAll(/(\d(?:\.5)?)\s*-?\s*bhk/gi)].map((m) => m[1]);
    const nums = direct.length ? direct : /bhk/i.test(s) ? bhks.map((m) => m[1]) : [];
    nums.forEach((n) => out.add(`${n} BHK`));
    if (/\bshop|retail|showroom/i.test(s)) out.add('Shop/Showroom');
    if (/\boffice/i.test(s)) out.add('Office');
    if (/\bvilla|bungalow|row ?house|duplex|tenement/i.test(s)) out.add(/villa/i.test(s) ? 'Villa' : /row ?house|tenement/i.test(s) ? 'Row house' : /duplex/i.test(s) ? 'Duplex' : 'Bungalow');
    if (/\bplot/i.test(s)) out.add('Plot');
    if (/penthouse/i.test(s)) out.add('Penthouse');
    if (/\b1\s*rk\b/i.test(s)) out.add('1 RK');
  }
  return [...out].sort();
}

export function normStatus(...vals) {
  const s = vals.filter(Boolean).join(' ').toLowerCase();
  if (!s) return 'unknown';
  if (/ready|completed|complete|delivered|possession given|occupied|bu permission|handed over/.test(s)) return 'completed';
  if (/under[\s_-]?construction|ongoing|in progress|nearing/.test(s)) return 'under_construction';
  if (/upcoming|pre[\s-]?launch|new launch|launch(ing)? soon|coming soon|newly launched/.test(s)) return 'upcoming';
  if (/stalled/.test(s)) return 'stalled';
  if (/delay/.test(s)) return 'delayed';
  return 'unknown';
}

export function normCategory(v, name = '', configs = []) {
  const s = `${v || ''}`.toLowerCase();
  if (/mixed/.test(s)) return 'mixed_use';
  if (/plot/.test(s)) return 'plotted';
  if (/industrial|warehouse|logistic/.test(s)) return 'industrial';
  if (/commercial|office|retail|shop|it park|business/.test(s)) return 'commercial';
  if (/residential|apartment|villa|bungalow|flat/.test(s)) return 'residential';
  if (configs.some((c) => /BHK|Villa|Bungalow|Row|Duplex|Penthouse/.test(c))) return configs.some((c) => /Office|Shop/.test(c)) ? 'mixed_use' : 'residential';
  if (configs.some((c) => /Office|Shop/.test(c))) return 'commercial';
  return 'other';
}

export function normPhone(v) {
  const s = cleanStr(v); if (!s) return null;
  const digits = s.replace(/[^\d+]/g, '');
  return digits.length >= 8 ? s.replace(/\s+/g, ' ') : null;
}

export const REGION_BBOX = [71.6, 21.8, 73.2, 23.6]; // Ahmedabad–Gandhinagar–Sanand–Dholera
export function inRegion(lon, lat) { return lon >= REGION_BBOX[0] && lon <= REGION_BBOX[2] && lat >= REGION_BBOX[1] && lat <= REGION_BBOX[3]; }

export function similarity(a, b) {
  const A = new Set(normName(a).split(' ').filter(Boolean)), B = new Set(normName(b).split(' ').filter(Boolean));
  if (!A.size || !B.size) return 0;
  let inter = 0; for (const x of A) if (B.has(x)) inter++;
  return inter / Math.max(A.size, B.size);
}

/** Registrable domain (handles .co.in, .gov.in, .org.in etc.) — used to count independent sources. */
export function siteOf(url) {
  try {
    const parts = new URL(url).hostname.replace(/^www\./, '').split('.');
    const twoLevel = /^(co|gov|org|net|ac|nic|res|edu)$/.test(parts.at(-2) ?? '') && parts.at(-1)?.length === 2;
    return parts.slice(twoLevel ? -3 : -2).join('.');
  } catch { return url; }
}
