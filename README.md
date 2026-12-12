# Ahmedabad Atlas

A 3D geographic real estate intelligence platform and digital twin for Ahmedabad, built so that every figure can be traced to its source.

> **Data status (updated).** Genuine project, developer, land, market and infrastructure data has been collected through a documented pipeline (see `docs/DATA_ACQUISITION.md` and `docs/COVERAGE_REPORT.md`); demo records are archived. The note below describes the first release.
>
> **Data status at first delivery.** The city model is real open data: map geography, 3D OSM building footprints, roads, metro and rail, flyovers, BRTS, amenities, AMC ward polygons and locality points. **Every project, developer, price, inventory and land-listing record currently loaded is a synthetic DEMO record.** These are flagged `is_demo=true`, drawn as hollow markers and labelled DEMO everywhere. No verified project data could be obtained in the build environment (see *Data-access limitations*). Load real records through **Admin → Import**.

![overview](docs/screenshots/01-overview-3d.png)

## Stack

| Layer | Choice | Why |
|---|---|---|
| Web app | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS 3 | Server routes and UI in one deployable unit, self-hostable |
| 3D map | MapLibre GL JS 6 (WebGL, `fill-extrusion`, terrain, clustering, heatmaps) | BSD licence with no vendor key. Handles vector tiles, 3D extrusion, terrain and GeoJSON in one engine |
| Basemap tiles | OpenFreeMap (OpenMapTiles schema, OSM data) | Free, no API key, can be self-hosted later |
| Satellite | EOX Sentinel-2 cloudless **2016** (CC BY 4.0) | The only legally reusable free imagery found. Later vintages are non-commercial. A licensed high-resolution provider can be set with an env var |
| Terrain | AWS / Mapzen Terrain Tiles (terrarium) | Open, no key |
| Database | PostgreSQL 16 + PostGIS 3, pg_trgm | Spatial indexes (GiST), `ST_DWithin`, intersections, aggregation, trigram search |
| Auth | bcrypt + signed JWT (HS256) in an httpOnly cookie, edge middleware, **Postgres row-level security** | Roles are enforced by the database as well as the API |
| Charts | Recharts | Lightweight |

**Engines evaluated.** CesiumJS was not used: Google Photorealistic 3D Tiles require a Google key and licence, and Ion assets need an account. deck.gl was not needed because MapLibre natively covers clustering, heatmaps and extrusion at this data volume. The MapView component is the single integration point, so a 3D Tiles layer (Cesium, or a deck.gl `Tile3DLayer` overlay) can be added later without restructuring.

## Quick start (local)

```bash
# 1. Postgres 16 + PostGIS 3
sudo apt install postgresql-16 postgresql-16-postgis-3
sudo -u postgres psql -c "CREATE USER atlas WITH PASSWORD '...' SUPERUSER;" -c "CREATE DATABASE atlas OWNER atlas;"

# 2. App
cp .env.example .env.local        # fill in passwords + AUTH_SECRET (openssl rand -base64 48)
npm install                       # also copies the MapLibre worker into public/maplibre
npm run db:migrate                # creates schema, RLS policies and the atlas_app runtime role
#   -> set the atlas_app password to match DATABASE_URL:  ALTER ROLE atlas_app PASSWORD '...';
npm run db:seed                   # real open data + isolated DEMO data   (db:seed:nodemo = no demo)
npm run build && npm start        # http://localhost:3000
```

The seed reads cached source files from `data/raw` and `data/processed`, so it is reproducible offline. To refresh from source, run `npm run data:fetch && npm run data:process` (this respects Nominatim's 1 request/second limit).

The initial super administrator comes from `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`. Change the password after first login.

## Deployment

### Fastest: Render (free tier, ~10 minutes)
1. Render dashboard → **New → Blueprint** → pick this repo. `render.yaml` creates a Postgres 16 database and the web service.
2. When prompted, set `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD`.
3. On first boot, `npm run start:prod` enables PostGIS, runs migrations and seeds the data. Later boots skip seeding.

On free plans the service sleeps when idle and the free database expires after 30 days, so upgrade both for real use. Uploads use local disk, which is ephemeral on Render: attach a persistent disk or S3 before relying on document uploads.

### Docker (any VPS)
`AUTH_SECRET=$(openssl rand -base64 48) SEED_ADMIN_PASSWORD=... docker compose up --build` starts PostGIS and the app on port 3000, with the runtime connection under RLS through the `atlas_app` role.

### Other hosts
`npm ci && npm run build`, then `npm run start:prod` with `DATABASE_URL_OWNER` (required). Optionally set `DATABASE_URL=postgres://atlas_app:<password>@…` so queries run under row-level security; the bootstrap applies that password to the role. Without it, the app uses the owner connection: API role checks still apply, but database RLS is bypassed.

### Notes

- **Any Node host + managed Postgres with PostGIS** (Supabase, Neon, RDS, Crunchy, or self-hosted). Run `db:migrate` against the owner URL and point `DATABASE_URL` at the non-owner `atlas_app` role so that RLS applies.
- **Supabase:** the migrations are plain SQL and PostGIS is built in. The app uses its own session and RLS GUCs (`app.role`, `app.user_id`), so Supabase Auth is optional.
- **Uploads:** stored outside `/public` in `UPLOAD_DIR` and served through `/api/files/:name` with a strict CSP. For multiple instances, swap in S3-compatible storage (single module: `src/app/api/admin/upload`).
- **Rate limiting** is in-memory per instance. Use Redis behind a load balancer.
- **Backups:** `pg_dump -Fc atlas > atlas-$(date +%F).dump` on a schedule; the audit log and `record_versions` are in the same database.
- **Production tiles:** self-host OpenFreeMap/Planetiler tiles and set `NEXT_PUBLIC_VECTOR_STYLE_BASE`.

## Verified implemented features

All of these were exercised in the running app (see `docs/TEST_RESULTS.md` and `docs/screenshots/`).

- **3D map:** real lat/lon, OSM 3D building extrusion (click a building to highlight it and see its height provenance), 2D/3D toggle, tilt/rotate/zoom, compass, scale, geolocation, fullscreen, dark/street/satellite basemaps, optional terrain, smooth fly-to, clustering with viewport-based queries.
- **Layers (independent toggles, each with source and date):** projects, land polygons, localities with OSM boundaries where they exist, AMC wards, derived AMC limit, metro lines and stations, rail and stations, highways and ring road, flyovers and bridges, BRTS, roads under construction, airport, five amenity groups, and your own GeoJSON/KML overlay. Planning layers without data (TP schemes, DP zoning, flood) are shown disabled with the reason.
- **Project explorer:** fly-to, footprint highlight, schematic towers at estimated heights, floor-selection mode with transparent slabs, pricing chart separated by area basis, inventory chart by observation kind, absorption, status history, nearby amenities at 1/3/5/10 km (straight-line), radius rings, competitors, contacts, provenance list, standalone page `/projects/:slug`.
- **Land:** polygon parcels, area in sq ft/sq yd/m²/acre/hectare/vigha, rate conversions, nearby rates and developments, unverified-title warnings, GeoJSON/KML export per parcel, draw-and-analyse polygon tool, distance and area measurement.
- **Analytics:** 12 heatmap layers. Layers without data report *unavailable* instead of being interpolated. Each shows unit, sample size, date range, sources and demo share, and warns when area bases are mixed.
- **Locality dashboard** (OSM boundary or a clearly stated 2 km radius), side-by-side comparison of up to 4 localities, printable locality report.
- **Timeline:** year slider with play, launched and completed counts, map filtered to launch year ≤ the selected year, median asking rate. Built only from recorded observations.
- **Developers:** directory, portfolio on the map, filter by developer, no ratings.
- **Search:** projects, developers, localities, wards, survey/block/TP/FP numbers, RERA numbers, OSM landmarks, `lat,lng` coordinates.
- **Filters:** about 20 filters (type, status, configuration, budget, rate, developer, locality, launch and possession year, RERA, metro and road distance, inventory, verification class, recency, demo toggle) that update the map and the list together.
- **Compare** up to 4 projects or parcels, with a data-completeness bar, area-basis warning, CSV export and print/PDF report.
- **Calculators:** EMI, acquisition cost, gross and net yield, appreciation scenarios with ROI/CAGR, area and rate conversion (unit-tested).
- **Ask assistant:** a deterministic natural-language parser that turns questions into validated filters and answers only from database rows, listing its sources. No API key needed. See `docs/ASSISTANT.md`.
- **Sharing:** the URL keeps camera, basemap, 2D/3D, layers, heatmap, filters, selection, comparison and timeline. Copy link, per-record share links, PNG map snapshot, CSV/GeoJSON/KML export.
- **Accounts:** register/login, private shortlist, saved map views, correction submissions.
- **Admin control centre:**
  - Project, land and developer CRUD with map pickers for markers and boundaries; archive instead of delete.
  - Price and inventory observations; document/image upload (MIME and magic-byte checked).
  - CSV/XLSX/GeoJSON/KML import with preview, row-level errors and duplicate detection.
  - **Lower-confidence data never overwrites higher-verified data** (it is queued as a conflict).
  - Review queue, version history with restore, users and roles, append-only audit log.
- **Real data pipeline:** collected and cited research records are normalised, deduplicated (RERA number, then name and developer; RERA numbers shared by different projects are distrusted), merged field by field with conflicts recorded, geocoded with an explicit accuracy class, and loaded on every deploy. It runs weekly freshness checks and has an admin **Data coverage** dashboard. See `docs/DATA_ACQUISITION.md` and `docs/COVERAGE_REPORT.md`.
- **Honest locations:** exact building, project site (developer pin or Plus Code), approximate (address, listing pin or conflicting pin), or area-level only. Area-level markers are fainter, and clicking a point where projects share a position lists them all.
- **Market history:** published statistics from 16 publishers (2014–2026), each kept at the publisher's own geography and definition; disagreements are kept side by side.
- **Security:**
  - Roles: super_admin, admin, data_editor, analyst, registered, plus anonymous public.
  - Postgres RLS enforced through a non-owner runtime role.
  - zod validation, rate limiting, CSV formula-injection guard, protected `/admin`, no secrets in client code.

## Data-access limitations (transparent)

| Source | Status | Effect |
|---|---|---|
| GujRERA | Portal unreachable from the build environment; no public API verified | No verified projects. Use `public/templates/projects_template.csv` with authorised exports |
| AMC open data / GIS | Unreachable | Wards come from the DataMeet community digitisation (vintage unknown, may predate later AMC expansions) |
| AUDA DP / TP schemes / limits | Published as PDF maps, no GIS API | Layers shown as *not loaded*. Import digitised boundaries via Admin → Import → boundaries |
| AnyROR land records | CAPTCHA-protected, deliberately not automated | Title, ownership and NA status are always labelled unverified |
| IGR / Garvi registered transactions | No bulk or API access | Transaction layers report *unavailable* |
| Overpass API | Unavailable during build | OSM data extracted from OpenFreeMap vector tiles instead (same ODbL data) |
| Routing / isochrones | No licensed routing service configured | All distances are straight-line and labelled that way |
| High-resolution imagery, photorealistic 3D tiles | Licence and API key required | Sentinel-2 at 10 m is used; the provider is configurable |
| Building heights | OSM coverage in Ahmedabad is sparse (~2,700 footprints in the extract) | Heights shown as *estimated*. The density layer is labelled "OSM mapping coverage" |
| Metro status | OSM geometry only | Shown as "status not independently verified" until GMRC data is entered |

The full register is in `docs/DATA_SOURCES.md` and in the app (ⓘ panel), loaded from the `data_sources` table.

## Adding and updating real estate information

1. Sign in as `data_editor` or above → **/admin**.
2. **Bulk:** Import → choose a target → upload a CSV/XLSX/GeoJSON/KML built from `public/templates/*` (field guide: `public/templates/README.md`) → review the validation report → **Commit**.
3. **Single record:** Projects → New/Edit. Place the marker or draw the boundary on the map, fill in provenance (verification class, source code, URL, dates), then save. Add price and inventory observations and upload brochures or photos from the same screen.
4. Set `visibility=public` only after checking. Each save creates a version; **Restore** rolls back.
5. If an update carries a lower verification class than the stored record, it lands in the **Review queue** as a conflict.
6. Once real data is loaded, remove the demo data with `npm run db:seed:nodemo`. That re-seeds reference data and **deletes all project, land and developer records**, so run it before importing, or archive demo records individually.

## Expanding to other cities

City is a first-class entity (`cities` table, with `city_id` on every spatial table).

1. Insert a `cities` row (centre, bbox).
2. Run the tile extract (`scripts/fetch-osm-tiles.mjs` with a new bbox) and the Nominatim locality list for that city.
3. Load ward or planning boundaries via Admin → Import → boundaries.
4. Add a city switcher that sets the camera and passes `city` to the APIs. The queries are already bbox/spatial, so no schema change is needed.

Gandhinagar and GIFT City are already partly covered (metro phase 2 and POIs are in the extract).

## Project layout

```
db/migrations/        SQL migrations (schema, RLS, analytics)
scripts/              migrate, seed, data fetch/process (OSM tiles, Nominatim)
data/raw, processed/  cached source data used by the seed (with provenance)
src/app/              pages (map, admin, login, project/developer/locality pages) + API routes
src/components/       MapView (MapLibre), panels, detail views, modals, UI kit
src/lib/              db (RLS context), auth, repo (spatial SQL), importer, schemas, shared vocab/filters/calculators/NL parser
public/templates/     import templates + field guide
tests/                unit + API integration tests, Playwright screenshot run
docs/                 data sources, architecture, assistant, test results, screenshots
```

## Licences and attribution

The map shows attribution for OpenStreetMap contributors (ODbL), OpenFreeMap/OpenMapTiles, DataMeet (CC BY-SA 2.5 IN), EOX Sentinel-2 cloudless (CC BY 4.0, when satellite is active) and Mapzen/AWS terrain. Derived OSM data in `data/processed` stays under ODbL. The ward data is share-alike.
