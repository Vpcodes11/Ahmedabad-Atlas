# Test results — 2026-12-10

Environment: Ubuntu, Node 22, PostgreSQL 16.11 + PostGIS 3, Next.js 15.5 production build (`next start`), headless Chrome (SwiftShader WebGL).

## Automated (`npm test`) — 21/21 pass
| Suite | Tests | Covers |
|---|---|---|
| calc.test.mjs | 5 | EMI (₹50 L, 9%, 20 y → ₹44,986.30), acquisition cost, gross/net yield, compounding, area/rate conversions (acre↔m², sq yd↔sq ft, hectare↔acre, rate/sq ft→/sq yd) |
| nlquery.test.mjs | 4 | locality longest-match, budget/BHK parsing, "last two years", metro proximity |
| api.test.mjs | 12 | data loads; filters change results (status, category, demo toggle, metro); project detail + nearby; search (locality, POI, coordinates, survey no.); heatmaps report *unavailable* rather than inventing values, and warn on mixed area bases; assistant structured parsing (all 4 spec examples); CSV/GeoJSON/KML export; anonymous write → 401, `/admin` → redirect, wrong password → 401; **RLS blocks anon INSERT at the database level** and hides users from registered role; admin create → draft hidden from public (404) → update (v2) → **lower-confidence update queued, not applied** → version restore; CSV import preview with row error (`lon` out of range) → commit → duplicate detected on re-import |

## Browser run (`npm run test:e2e`) — 18 screenshots in `docs/screenshots/`
Verified visually: 3D map centred on Ahmedabad with OSM extrusions; tilt/rotate; 2D mode; dark/street/satellite; project fly-to + footprint + schematic towers; floor mode; heatmap with legend/sample size/warnings; wards + metro + rail + highways + BRTS; locality dashboard with radius analysis area; satellite; filters panel; assistant answer; comparison table with completeness and Unavailable cells; polygon measurement + analysis; calculators; timeline; admin dashboard, project edit with map picker, import validation report; mobile map + bottom-sheet detail.

Console: no application errors. One external 404 is reported by the tile host's font server for an emoji glyph range (`Noto Sans Italic/128000-128255.pbf`). It is harmless.

## Defects found and fixed during testing
- MapLibre 6 ES-module worker not resolved by the bundler → served from `/public/maplibre` via `setWorkerUrl` (postinstall copy).
- Layer visibility not applied on first style load → applied in `addOverlays`.
- Camera fly-to lost when data arrived before the map → replayed on map `load`.
- "Delayed (verified)" label shown for unverified status → now "Delayed (unverified)" in grey.
- Missing sprite pattern in dark style; missing favicon; mobile toolbar overlap.
- Dynamic route type mismatch (`/api/files`) caught by build type-check.

## Real-data release (2026-12-12)
- `npm test`: 22/22 (adds provenance checks: every genuine project cites ≥1 source and has a location class; market statistics endpoint; AUDA TP search).
- Pipeline checks run on each batch: prompt-injection marker scan of research files, JSONL validity, location conflict review (pins >12 km from stated locality are downgraded and recorded), manual review of OSM name matches, duplicate/orphan archiving.
- Defects found and fixed with real data: nearby-project distances always 0 (distance not returned), RERA numbers mangled by normalisation (official form has spaces/mixed case), corridor names beating specific localities, "Sarkhej–Gandhinagar Highway" matched as Sarkhej, pipeline localities missing in production, stale market rows after key change, shared RERA numbers merging different projects, stacked area-level markers unclickable.
