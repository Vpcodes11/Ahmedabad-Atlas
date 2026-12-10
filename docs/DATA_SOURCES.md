# Source & licensing register

Checked on 2026-12-10. The same register is stored in the `data_sources` table and shown in the app (ⓘ panel).

| Code | Organisation / dataset | Licence | Access method | Status | Used for | Notes |
|---|---|---|---|---|---|---|
| osm | OpenStreetMap contributors | ODbL 1.0 | Vector tiles (OpenFreeMap) decoded offline | **In use** | 3D buildings, roads, metro/rail lines & stations, highways, flyovers, BRTS, airport, 1,865 POIs, building-coverage grid | Community data; heights estimated when untagged |
| openfreemap | OpenFreeMap | Data ODbL / styles BSD-3 | Hosted tiles, no key | **In use** | Basemaps (dark, street) | Self-hostable |
| nominatim | OSM Foundation | ODbL | API, one-off, ≤1 req/s, cached | **In use** | 44 locality reference points, 8 OSM boundaries | 12 localities have no OSM place node → reference point from a nearby named feature, labelled *estimated* |
| datameet_wards | DataMeet India | CC BY-SA 2.5 IN | GitHub download | **In use** | 48 AMC ward polygons, derived AMC limit | Digitised from an AMC web map; vintage unknown |
| eox_s2 | EOX IT Services | CC BY 4.0 (2016 vintage only) | Tiles | **In use** | Satellite basemap | ~10 m resolution |
| aws_terrain | Mapzen / AWS Open Data | Open (SRTM etc.) | Tiles | **In use** | Optional terrain | |
| gujrera | Gujarat RERA | Govt terms | Manual import | Manual | Project registrations | Not reachable from build env; no public API verified |
| amc | Ahmedabad Municipal Corporation | Govt terms | — | Unavailable | Official wards/zones | Not reachable |
| auda | AUDA | Govt terms | Manual import | Manual | DP, TP schemes, AUDA limits | Published as PDFs |
| anyror | Revenue Dept. Gujarat | Govt terms; CAPTCHA | — | Unavailable | 7/12, 8A | Intentionally not automated |
| gmrc | Gujarat Metro Rail Corp. | Govt terms | Manual import | Manual | Metro status | Site reachable; status to be entered by editors |
| igr_gujarat | IGR Gujarat (Garvi) | Govt terms | — | Unavailable | Registered transactions | No bulk access |
| platform_editorial | Ahmedabad Atlas | — | Editorial | In use | Coarse jurisdiction notes (Gandhinagar, GIFT City, Dholera, Sanand) | Treated as *Estimated* |
| demo | Ahmedabad Atlas | — | Synthetic | In use | 36 projects, 4 developers, 9 land parcels, price & inventory series | **Not real.** Flagged `is_demo` |

## Provenance model
Every fact table carries `source_id, source_url, source_published_on, retrieved_on, verification, confidence`. The verification classes are, in rank order: officially_verified > developer_reported > market_reported > user_submitted > estimated > unavailable. Imports and edits cannot replace a higher-ranked record with a lower-ranked one; those changes go to review instead.

OSM-derived data is classed `user_submitted` (community-mapped) with `medium` confidence.
