# Infra research + official-data access log (2026-12-10)

Shell egress: outbound HTTPS works via agent proxy (curl). All "reachable" verdicts below are from curl in this session unless marked "search-only".

## Workstream 1 — coverage log

### Metro (done first)
- gujaratmetrorail.com/project-overview2/ — 200; Phase-I/II/2A/2B lengths, station counts, opening chronology. Last updated 09-Dec-2026.
- gujaratmetrorail.com/milestones2/ — 200; dated milestones (2019-03-06, 2022-09-30, 2024-09-16, 2026-01-11).
- gujaratmetrorail.com/ahmedabad/ — 200; station selector lists 54 operational stations + 8 "(WORK IN PROGRESS)" (Phase-2A/2B).
- gujaratmetrorail.com/ahmedabad/information-of-entry-exit-gate-at-entrance/ — 200; per-line station lists (EW 18 incl. Old High Court, NS 14, Phase-2 22) with elevated/underground.
- Station opening dates: GMRC gives month-level for early Phase-I; per-station dates cross-checked with DeshGujarat (2024-09-13, 2025-04-25, 2025-09-27, 2026-11-27), The Metro Rail Guy (2024-09-16), Indian Infrastructure (2026-01-13), Construction World (2026-01-16), and Wikipedia list (type "other").
- Conflict noted: Wikipedia gives 2019-03-04 for Vastral/Rabari Colony/Nirant/Amraiwadi; GMRC overview says Nirant Apr 2019, Amraiwadi May 2019, Vastral & Rabari Colony Mar 2021. GMRC value used; Wikipedia value kept in details.
- Phase-2A approval: pmindia.gov.in (Cabinet, 2026-06-10). Phase-2B approval: pmindia.gov.in (Cabinet, 2026-02-24). 2B station names only from GMRC selector (line assignment inferred, flagged in record).
- Records: 6 metro_line, 62 metro_station.

### Bullet train (MAHSR)
- pib.gov.in PRID=2226523 (2026-02-11) — 200; 12 stations, Gujarat progress, foundations done at Ahmedabad & Sabarmati.
- pib.gov.in PRID=2241225 (2026-03-17) — 200; no Ahmedabad/Sabarmati-specific progress (Surat/Bilimora/Anand/Vadodara/Bharuch/Vapi only).
- businesstoday.in (2026-08-16) and swarajyamag.com (2026-09-25) used for station progress; they disagree slightly on Ahmedabad station (structural complete vs roof steel in progress) — noted in record.
- nhsrcl.in — connection reset (unreachable from this sandbox).

### Roads / flyovers / bridges / riverfront / airports / expressway / GIFT / BRTS
- DeshGujarat articles (SP Ring Road 2026-11-16 & 2026-07-15; SG Hwy elevated corridor 2026-11-09; Sattadhar 2026-03-28; Vadaj 2026-08-17 & 2026-09-23; Bhat cable-stayed 2026-07-05; Riverfront 2026-10-05 & 2026-11-16; SVPI NITB 2026-07-27 & 2026-09-23; Dholera airport 2026-07-14; Dholera expressway 2026-03-30; GIFT City 2026-04-29) — all 200.
- Construction World (Vadaj + Makarba ROB, 2026-09-26), IANS (Sattadhar, 2026-04-28), Swarajya (Bhat 2026-07-06; expressway inauguration 2026-03-31), Indian Masterminds (Dholera O&M 2026-11-03), Asianet/ANI (BRTS 2026-02-12).
- Failures: lokmattimes.com 403; latestly 502; newkerala 403; ahmedabadcity.gov.in (AMC) connection reset — so no AMC-official BRTS/flyover data.
- Conflicts flagged in details: Sattadhar length/cost (975 m/Rs 103.63 cr vs 936 m/~Rs 90 cr); Vadaj cost (Rs 107 / 127.92 cr vs Rs 620 mn) and date (09-23 vs 09-24).
- Dholera airport: no evidence of commercial operations found; latest source (2026-11-03) still "upcoming" -> under_construction.
- Gaps: no AMC/AUDA official list of under-construction flyovers; Hatkeshwar bridge, Bhaijipura flyover progress, AMC road-widening notices not sourced (AMC site unreachable).

### TP schemes (kind "other")
- DeshGujarat (2026-05-30, 2026-08-15, 2026-09-04, 2026-09-19) and Constro Facilitator (2022-09-06, 2023-01-18, 2023-02-27) for state sanctions; AUDA TPScheme.aspx for cross-check.
- Note: AUDA TP page says TPS 419 Aslali draft sanctioned 04/12/2019 but its own F-form PDF header reads 04-12-2018.

### Record totals (infra.jsonl): 112
metro_station operational 54, under_construction 8; metro_line operational 4, under_construction 2; rail under_construction 3; road operational 2, under_construction 1; bridge operational 4, approved 2, under_construction 1; airport under_construction 2; business_park proposed 1; other (TP schemes, riverfront, BRTS) approved 22, under_construction 2, operational 1, proposed 2, cancelled 1.

## Workstream 2 — official-data access diagnosis (2026-12-10/11)

Network note: from this sandbox, connections to most *.gujarat.gov.in hosts, data.gov.in / api.data.gov.in / ap.data.gov.in, ahmedabadcity.gov.in, nhsrcl.in, rera.mohua.gov.in are reset at TLS/tunnel stage (curl error 35, proxy reports "ws_closed_mid_exchange"). This looks like upstream refusal of non-Indian/cloud egress, not a 403 policy block. Not worked around. Re-test from an Indian residential/office IP. WebFetch on gujrera failed (robots.txt unreachable); WebFetch on data.gov.in needed approval that was not given, so it was not retried.

| Source | URL | Offers | Format | Licence/terms | Reachable here | Ingestible? |
|---|---|---|---|---|---|---|
| GujRERA public portal | https://gujrera.gujarat.gov.in/ | Login-free project search by name/RERA no.; "View More" project pages with approved plans, layouts, carpet areas, booking status, completion dates, progress reports, promoter/architect/CA details; >17,000 projects; new "Promoter's Track Record" section (DeshGujarat 2026-11-25) | JS single-page app (hash routes), PDFs per project | Not read (site unreachable) | NO (conn reset) | Per-project manual lookups are legitimate. No documented open API or bulk download found. Do not bulk-crawl the SPA's backend without written permission. Best route: ask GujRERA for a data extract or RTI. |
| GujRERA quarterly / registered-project PDF lists | n/a | None found via search; third-party mirrors only (Scribd "Projects" PDFs, landeed.com) | — | third-party | — | Do not use third-party mirrors as official |
| data.gov.in (OGD India) | https://www.data.gov.in/ ; ap.data.gov.in resource "State/UTs-wise RERA Implementation Progress Report as on 19-03-2022" | Only state-level aggregate RERA counts (no project-level Gujarat dataset found) | CSV/JSON/XLS via OGD API (key needed for API, free signup) | Govt Open Data License – India (GODL) | NO (conn reset; one 503) | Aggregates only; not useful for project mapping |
| MoHUA RERA Status Tracker | mohua.gov.in/upload/uploadfiles/files/RERA-Tracker-as-on-29-09-2025-Hindi.pdf (and earlier) | State-wise counts of registered projects/agents | PDF | govt publication | mohua.gov.in 200, but old /upload/ paths now 302 -> 404 (site migrated) | Aggregates only; find new path on mohua.gov.in |
| Gujarat state open data portal | — | No dedicated Gujarat OGD portal found; Gujarat datasets appear on data.gov.in. Aggregators (dataful.in, indiastat) are not official/free | — | — | — | — |
| AUDA TP Scheme page | https://auda.org.in/TPScheme.aspx | Table of 94 AUDA TP schemes with draft/prelim/final sanction dates + "F Form" PDFs (/uploads/TPScheme/<id>.pdf, ~1.2 MB each) + map images (/uploads/TPScheme/<id>.jpg hidden fields) | HTML table, text PDFs (Gujarati), JPG | No terms stated | YES (200) | YES. Table saved as CSV. F-forms give plot-wise original/final plot areas and valuations (contain owner names: personal data, handle carefully). Table looks stale (latest draft date 2022). |
| AUDA DP-2021 (RDP) page | https://auda.org.in/RDP/ | Draft DP-2021 (2nd revised) zoning map (JPG 12600x12600, 53 MB), DP 1987/2002 maps, "AUDA REVISED DEVELOPMENT PLAN 2022 MAP" PDF (323 MB, not downloaded: .../rdp/audareviseddevelopmentplan2022map04112022064034976.pdf), GDCR 2017, gazette notifications | JPG/PDF raster | None stated | YES | Partly: raster maps need georeferencing/digitising. No shapefile/KML/GIS service. |
| AUDA "Development" page | https://auda.org.in/Content/development-46 | List of 45 TP schemes under preparation with zone and area (ha) | HTML | — | YES | Yes (small table) |
| AUDA Downloads | https://auda.org.in/LC/ | Forms, empanelled professional lists, ring road note | PDF | — | YES | Not property data |
| AUDA building permission | ODPS link -> https://townplanning.gujarat.gov.in ; CIMS https://cims.auda.org.in (login) | Online Development Permission System (applications, POR registration). No public list of approved permissions found | Web app | — | townplanning.gujarat.gov.in NO; CIMS needs login (not attempted) | No. Use RTI or AMC/AUDA published lists if any |
| AMC website / GIS | https://ahmedabadcity.gov.in/ (incl. /Uploads/TpInfo/City_Planning728c.pdf, Town_Planning.pdf, BPSP_PROCEDURE.pdf seen in search) | TP info PDFs, BRTS pages. AMC approved a new city-wide GIS-MIS (LiDAR, 1:500 base map, 25 lakh property IDs) on 2026-08-29, not yet public | PDF/HTML | — | NO (conn reset) | Retry from Indian IP. No public AMC GIS/WMS endpoint found |
| AMC wards (community) | https://github.com/datameet/Municipal_Spatial_Data/tree/master/Ahmedabad | 48 AMC wards, ward/zonal offices, facilities | GeoJSON/KML | CC BY 4.0 (digitised from govt maps, not official) | YES | YES (downloaded). Check boundary vintage against AMC delimitation |
| OpenCity "Amdavad Wards Map 2024" | https://data.opencity.in/dataset/amdavad-municipal-corporation-wards-map-2024 | 2024 ward map | likely GeoJSON/KML | not read | 403 | Retry later; licence unknown |
| MIT GeoData | https://geodata.libraries.mit.edu/record/gismit:IN_AHMEDABAD_F7WARD_2001 | 2001 ward boundaries | shapefile | MIT terms | 200 (page) | Historical only |
| GMRC | https://www.gujaratmetrorail.com/ | Station lists/status (HTML), timetable PDFs, route map JPG (/ahmedabad/wp-content/uploads/RoutInfo/GMRC-Route-Map.jpg) | HTML/PDF/JPG | Website policies page exists | YES | Yes (used). wp-json REST API returns a WordPress error page, so it is not usable |
| ISRO Bhuvan / BISAG-N | https://bhuvan.nrsc.gov.in/ , https://bisag-n.gov.in/ | National thematic WMS layers (LULC etc.) | WMS/web | per-site terms | YES (200) | Possible for base layers (not explored in depth) |

### Downloaded (data/real/downloads/), all by plain unauthenticated GET
- auda_tp_scheme_list_2026-12-10.csv (parsed from AUDA TPScheme.aspx)
- auda_tp_fforms/116.pdf (sample F-form, TPS 419 Aslali)
- auda_rdp/RDP2021_map_Basemap-36X36.jpg, Note_on_RDP2021.pdf, Notification_AUDA_Sanctioned_RDP.pdf, auda_villages.pdf
- datameet_ahmedabad/Wards.geojson, Ward_office.geojson, Zonal_office.geojson (community, CC BY 4.0)
- MoHUA RERA tracker PDFs: attempted, 404 after redirect (not saved)
