# Architecture

```
Browser (Next.js client)
 ├─ MapView (MapLibre GL 6) ── vector tiles: OpenFreeMap  · raster: EOX S2 · DEM: AWS terrarium
 │    sources: projects (clustered, viewport bbox query), land, infra, pois, wards, localities, heat, selection, draw
 ├─ zustand store  ⇄  URL state (camera, layers, filters, selection, compare, timeline)
 └─ panels / detail / modals  →  fetch /api/*
Next.js route handlers (Node runtime)
 ├─ route() wrapper: rate limit, session (JWT cookie), role gate, zod errors
 ├─ withDb(session): BEGIN; set_config('app.role', …); set_config('app.user_id', …)  → RLS
 └─ repo.ts spatial SQL: ST_MakeEnvelope bbox, ST_DWithin proximity, ST_Intersects area, percentile aggregates
PostgreSQL 16 + PostGIS 3
 ├─ owner role `atlas` (migrations/seed)    ├─ runtime role `atlas_app` (NOBYPASSRLS)
 └─ RLS policies on every table; audit_logs append-only
```

## Data model (tables)
cities · admin_boundaries · localities · developers · projects · towers · floors · units · project_status_history · inventory_observations · price_observations · transaction_observations · land_parcels · land_listings · infrastructure · pois · geo_layers · analytics_cells · documents · verification_records · data_sources · users · collections · saved_items · map_views · submissions · import_batches · record_versions · audit_logs

Prices are observations with `area_basis` (carpet / built-up / super built-up / plot). Inventory observations have `inventory_kind` (advertised availability / developer-reported bookings / registered sales). History comes from the observation tables, not from overwritten columns.

## Performance
- Projects are fetched for the viewport plus a 35% margin, debounced, and clustered client-side (cluster max zoom 13).
- GiST indexes on all geometries; trigram indexes for search; large line layers simplified server-side.
- Buildings are streamed as vector tiles; extrusion starts at z13, and only the selected project's towers are added as GeoJSON.
- On mobile, the map stays full-screen and panels become bottom sheets. Labels are optional and collide.
