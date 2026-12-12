// Writes docs/COVERAGE_REPORT.md from the database (genuine data only).
import fs from 'node:fs';
import pg from 'pg';
import { loadEnv } from '../env.mjs';
loadEnv();
const db = new pg.Client({ connectionString: process.env.DATABASE_URL_OWNER }); await db.connect();
const q = async (s) => (await db.query(s)).rows;
const [t] = await q(`SELECT count(*) FILTER (WHERE NOT is_demo AND visibility <> 'archived') projects, count(*) FILTER (WHERE NOT is_demo AND visibility='public') published,
  count(*) FILTER (WHERE NOT is_demo AND visibility <> 'archived' AND geocode_accuracy='exact_building') exact_building, count(*) FILTER (WHERE NOT is_demo AND visibility <> 'archived' AND geocode_accuracy='project_site') project_site,
  count(*) FILTER (WHERE NOT is_demo AND visibility <> 'archived' AND geocode_accuracy='approximate_address') approx, count(*) FILTER (WHERE NOT is_demo AND visibility <> 'archived' AND geocode_accuracy='locality') locality,
  count(*) FILTER (WHERE NOT is_demo AND visibility <> 'archived' AND geocode_accuracy='unverified') unverified, count(*) FILTER (WHERE NOT is_demo AND visibility <> 'archived' AND rera_number IS NOT NULL) rera,
  count(*) FILTER (WHERE NOT is_demo AND visibility <> 'archived' AND jsonb_array_length(field_sources->'all_sources') >= 2) multi, count(*) FILTER (WHERE NOT is_demo AND visibility <> 'archived' AND jsonb_array_length(conflicts) > 0) conflicts FROM projects`);
const [o] = await q(`SELECT (SELECT count(*) FROM developers WHERE NOT is_demo) developers, (SELECT count(DISTINCT subject_id) FROM price_observations WHERE NOT is_demo) priced,
  (SELECT count(*) FROM land_parcels WHERE NOT is_demo AND visibility <> 'archived') land, (SELECT count(*) FROM market_observations) market, (SELECT to_char(min(period_start),'YYYY') FROM market_observations) m_from,
  (SELECT to_char(max(period_start),'YYYY') FROM market_observations) m_to, (SELECT count(DISTINCT publisher) FROM market_observations) publishers, (SELECT count(*) FROM tp_schemes) tp,
  (SELECT count(*) FROM infrastructure WHERE status_as_of IS NOT NULL) infra_status, (SELECT count(*) FROM localities) localities`);
const cats = await q(`SELECT category, count(*) n FROM projects WHERE NOT is_demo AND visibility <> 'archived' GROUP BY 1 ORDER BY 2 DESC`);
const locs = await q(`SELECT l.name, count(*) n, count(*) FILTER (WHERE p.geocode_accuracy IN ('exact_building','project_site')) site FROM projects p JOIN localities l ON l.id=p.locality_id WHERE NOT p.is_demo AND p.visibility='public' GROUP BY 1 ORDER BY 2 DESC`);
const devs = await q(`SELECT d.name, count(*) n FROM projects p JOIN developers d ON d.id=p.developer_id WHERE NOT p.is_demo GROUP BY 1 ORDER BY 2 DESC LIMIT 25`);
const pubs = await q(`SELECT publisher, count(*) n FROM market_observations GROUP BY 1 ORDER BY 2 DESC`);
const ints = await q(`SELECT * FROM source_integrations ORDER BY status, name`);
const land = await q(`SELECT coalesce(issuer,'(unspecified)') issuer, count(*) n FROM land_parcels WHERE NOT is_demo GROUP BY 1 ORDER BY 2 DESC LIMIT 15`);
await db.end();
const tbl = (rows, cols) => [`| ${cols.join(' | ')} |`, `|${cols.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${Object.values(r).join(' | ')} |`)].join('\n');
const md = `# Data coverage report — generated ${new Date().toISOString().slice(0, 10)}

Genuine data only. Synthetic demo records are archived and excluded from public views.

## Totals vs targets
| Item | Achieved | Target | Note |
|---|---|---|---|
| Genuine project records | ${t.projects} (${t.published} published) | 2,000+ | ${t.projects - t.published} unpublished (no usable location) |
| With RERA number | ${t.rera} | — | from developer pages; GujRERA itself is unreachable |
| Exact building / project site location | ${+t.exact_building + +t.project_site} | — | ${t.exact_building} OSM building matches, ${t.project_site} developer pins / Plus Codes |
| Approximate address / area-level only | ${t.approx} / ${t.locality} | — | area-level markers are drawn fainter and labelled |
| ≥2 cited sources | ${t.multi} | — | ${t.conflicts} records with recorded source conflicts |
| Developer profiles | ${o.developers} | 300+ | |
| Projects with published pricing | ${o.priced} | — | prices are dated observations |
| Land opportunities | ${o.land} | 1,000+ | official auctions/allotments prioritised |
| Market statistics | ${o.market} (${o.publishers} publishers, ${o.m_from} → ${o.m_to}) | 10+ yrs | kept at the publisher's geography |
| AUDA TP schemes (list) | ${o.tp} | — | no GIS boundaries published |
| Infrastructure with dated status | ${o.infra_status} | — | GMRC metro stations etc. |
| Localities | ${o.localities} | 100+ | |

**Why targets were not reached:** all eight research workstreams ran to completion. On 2026-12-12 a terms-of-use review excluded listing portals and a third-party GujRERA mirror whose terms forbid automated extraction or republishing (or whose robots.txt blocks AI crawlers); every record and field that depended only on them was removed (see \`config/source_policy.json\`). This more than halved the project count. What remains comes from developer websites, official/government pages, published research reports and news. Gujarat RERA (17,000+ registrations statewide) is the only complete project source and its portal refuses connections from this cloud environment (no bulk export or API). An official extract/RTI from GujRERA, or lookups run from an Indian network, would close most of the gap. Land: official auctions publish relatively few plots per year; the AMC and GIDC official sites block this environment.

## Projects by category
${tbl(cats, ['Category', 'Projects'])}

## Locality coverage
${tbl(locs, ['Locality', 'Projects', 'Site-located'])}

## Top developers by mapped projects
${tbl(devs, ['Developer', 'Projects'])}

## Market statistics by publisher
${tbl(pubs, ['Publisher', 'Observations'])}

## Land records by issuer
${tbl(land, ['Issuer', 'Records'])}

## Source integrations
${tbl(ints.map((i) => ({ name: i.name, status: i.status, method: i.method, detail: i.detail })), ['Source', 'Status', 'Method', 'Detail'])}
`;
fs.writeFileSync('docs/COVERAGE_REPORT.md', md); console.log(md.slice(0, 1800));
