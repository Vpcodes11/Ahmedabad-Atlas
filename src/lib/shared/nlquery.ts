// Deterministic natural-language → structured filter parser. Used when no AI key is configured,
// and as the validation layer for AI output (the AI may only propose these same structured fields).
import type { Filters } from './filters';

export interface ParsedQuery {
  intent: 'projects' | 'land' | 'compare_localities' | 'locality';
  filters: Filters;
  localities: string[]; // slugs mentioned
  explanation: string[];
  unparsed: string[];
}

const STATUS_WORDS: [RegExp, string][] = [
  [/under[\s-]?construction|ongoing|being built/, 'under_construction'],
  [/ready[\s-]?to[\s-]?move|completed|ready possession|finished/, 'completed'],
  [/upcoming|pre[\s-]?launch|new launch|launching/, 'upcoming'],
  [/delayed|stalled/, 'delayed'],
];
const CAT_WORDS: [RegExp, string][] = [
  [/commercial|office|shop|showroom/, 'commercial'],
  [/residential|apartment|flat|home|bhk/, 'residential'],
  [/plotted|plots?\b/, 'plotted'],
  [/mixed[\s-]?use/, 'mixed_use'],
  [/industrial|warehouse/, 'industrial'],
];

function money(numStr: string, unit: string | undefined) {
  const n = parseFloat(numStr.replace(/,/g, ''));
  const u = (unit || '').toLowerCase();
  if (/^(cr|crore|crores)$/.test(u)) return n * 1e7;
  if (/^(l|lakh|lakhs|lac|lacs)$/.test(u)) return n * 1e5;
  if (/^k$/.test(u)) return n * 1e3;
  return n;
}

export function parseQuery(input: string, localities: { slug: string; name: string }[], nowYear = new Date().getFullYear()): ParsedQuery {
  const text = input.toLowerCase().replace(/₹/g, ' rs ').replace(/\s+/g, ' ').trim();
  const f: Filters = {};
  const explanation: string[] = [];
  const mentioned: string[] = [];

  // localities (longest names first so "south bopal" wins over "bopal")
  let rest = text;
  for (const l of [...localities].sort((a, b) => b.name.length - a.name.length)) {
    const n = l.name.toLowerCase();
    const re = new RegExp(`\\b${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '[\\s-]?')}\\b`);
    if (re.test(rest)) { mentioned.push(l.slug); rest = rest.replace(re, ' '); }
  }

  let intent: ParsedQuery['intent'] = 'projects';
  if (/\bcompare\b|\bvs\.?\b|versus/.test(text) && mentioned.length >= 2) intent = 'compare_localities';
  else if (/\bland\b|\bplot for sale|parcel/.test(text)) intent = 'land';

  const statuses = STATUS_WORDS.filter(([re]) => re.test(text)).map(([, s]) => s);
  if (statuses.length) { f.statuses = statuses; explanation.push(`status: ${statuses.join(', ')}`); }
  if (intent !== 'land') {
    const cats = CAT_WORDS.filter(([re]) => re.test(text)).map(([, c]) => c);
    // "plots" inside "3 bhk" sentences is unlikely; dedupe
    if (cats.length) { f.categories = [...new Set(cats)]; explanation.push(`category: ${f.categories.join(', ')}`); }
  }

  const bhk = [...text.matchAll(/(\d)\s*(?:bhk|bed)/g)].map((m) => `${m[1]} BHK`);
  if (bhk.length) { f.configs = [...new Set(bhk)]; explanation.push(`configuration: ${f.configs.join(', ')}`); }

  const under = text.match(/(?:under|below|less than|upto|up to|within|max(?:imum)?|<)\s*(?:rs\.?\s*)?([\d.,]+)\s*(cr|crore|crores|l|lakh|lakhs|lac|lacs|k)?\b/);
  const above = text.match(/(?:above|over|more than|min(?:imum)?|>)\s*(?:rs\.?\s*)?([\d.,]+)\s*(cr|crore|crores|l|lakh|lakhs|lac|lacs|k)?\b/);
  const perSqft = /(per|\/)\s*(sq\.?\s*ft|sqft|square feet)/.test(text);
  if (under && !/km|minute|year/.test(text.slice(under.index!, under.index! + under[0].length + 4))) {
    const v = money(under[1], under[2]);
    if (perSqft) { f.rateMax = v; explanation.push(`asking rate ≤ ₹${v.toLocaleString('en-IN')}/sq ft`); }
    else if (under[2]) { f.budgetMax = v; explanation.push(`budget ≤ ₹${v.toLocaleString('en-IN')}`); }
  }
  if (above && above[2]) { const v = money(above[1], above[2]); if (perSqft) f.rateMin = v; else f.budgetMin = v; explanation.push(`${perSqft ? 'rate' : 'budget'} ≥ ₹${v.toLocaleString('en-IN')}`); }

  const metro = text.match(/(?:within\s*([\d.]+)\s*km\s*(?:of|from)\s*(?:a\s*)?metro)|(?:(?:near|close to|next to)\s*(?:a\s*)?metro)/);
  if (metro) { f.metroKm = metro[1] ? Number(metro[1]) : 1; explanation.push(`within ${f.metroKm} km of a mapped metro station (straight-line)`); }
  const road = text.match(/(?:near|close to|along|on)\s*(?:the\s*)?(?:sp ring road|ring road|sg highway|highway)/);
  if (road && !mentioned.includes('sp-ring-road') && !mentioned.includes('sg-highway')) { f.roadKm = 1; explanation.push('within 1 km of a motorway/trunk road'); }

  const lastN = text.match(/(?:last|past)\s*(\d+|two|three|four|five)\s*years?/);
  const sinceY = text.match(/(?:since|after|from)\s*(20\d\d)/);
  const inY = text.match(/(?:launched|launch)\s*(?:in)\s*(20\d\d)/);
  const words: Record<string, number> = { two: 2, three: 3, four: 4, five: 5 };
  if (lastN) { const n = Number(lastN[1]) || words[lastN[1]]; f.launchFrom = nowYear - n; explanation.push(`launched since ${f.launchFrom}`); }
  else if (sinceY) { f.launchFrom = Number(sinceY[1]); explanation.push(`launched since ${f.launchFrom}`); }
  else if (inY) { f.launchFrom = f.launchTo = Number(inY[1]); explanation.push(`launched in ${inY[1]}`); }

  const poss = text.match(/possession\s*(?:by|before|in)\s*(20\d\d)/);
  if (poss) { f.possessionTo = Number(poss[1]); explanation.push(`possession by ${poss[1]}`); }
  if (/rera[\s-]?registered|with rera/.test(text)) { f.reraOnly = true; explanation.push('RERA number recorded'); }

  if (intent !== 'compare_localities' && mentioned.length === 1) { f.locality = mentioned[0]; explanation.push(`locality: ${mentioned[0]}`); }
  if (intent === 'projects' && mentioned.length === 1 && !Object.keys(f).some((k) => k !== 'locality') && /^(show|tell|about|what)/.test(text) === false && text.split(' ').length <= 3) intent = 'locality';

  const unparsed = rest.split(/\s+/).filter((w) => w.length > 3 && !/show|find|projects?|with|near|under|below|crore|lakh|launched|years?|last|past|apartments?|flats?|homes?|available|close|stations?|metro|compare|land|construction|commercial|residential|plots?|ready|move|upcoming|completed|ongoing|from|that|have|between|ring|road|highway/.test(w));
  return { intent, filters: f, localities: mentioned, explanation, unparsed };
}
