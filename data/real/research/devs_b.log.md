# devs_b coverage log (developer portfolios, group B) — 2026-12-10

## Shilp Group
- shilp.co.in -> redirects to shilpgroup.com (React SPA, no server HTML). Data pulled from the site's own public JSON API (backend.shilpgroup.com/api/projects?type=residential|commercial|plots, /api/public/project-tree) found in the site JS bundle.
- 11 detailed projects (RERA, address, map ll= coords from embedded map URL); 42 additional names from Project Tree (year + locality only, status not stated -> unknown). plots API returned 0.

## Swati Procon
- swatiprocon.com (Reecosys template, server-rendered). 10 projects (2 ongoing/new, 8 completed) — all project pages read; coords from per-project Google Maps embed (!3d/!2d) in page data. Crimson page has no address/RERA.

## Gala Group (Gala Infrastructure)
- galagroup.in is a different (Bengaluru) Gala Group — not used. Official Ahmedabad site: galainfra.com (static WP export). Ahmedabad projects list + homepage timeline read; project pages found by crawling prev/next links (gala-hub, gala-hubanx, gala-ikebana, gala-goldcrest, gala-empire, marigold, orchid-sky, gala-marvella, gala-eternia, gala-celestia). Mumbai projects (gala-quest) excluded. Other slugs (gala-glory etc.) redirect to homepage -> list-only records.
- Le Parque villas (leparque.com): Gala Amara, Gala Acasa at Pipan; no RERA on pages.
- Note: Gala Eternia page shows same RERA as Gala Goldcrest (flagged in notes).

## Sheetal Infrastructure
- sheetalinfra.com (PHP, server-rendered). 6 project pages (dharohar, gharana, indus, aqua, westpark-residency, imperia) with RERA + map embeds; status not stated on pages -> unknown. 6 historical projects (Vedika x4 in Gandhinagar, Enigma, CASA Vyoma) from homepage history.

## Sun Builders Group
- sunbuilders.in (static HTML). Ongoing list + 9 ongoing project pages (address, Google Maps embed coords, RERA-area figures). RERA numbers only as certificate images -> not transcribed. Kimana Towers microsite (thekimanatowers.com) has RERA text.
- Archive page (project library 1981-2024) parsed: 57 historical/delivered projects with type, locality, built-up area and period. Upcoming page lists only unnamed placeholders (Ambli BRT offices, Shilaj homes, Science City offices, Sarkhej-Sanand leasing, Dholera) -> not recorded.
- sunbuilders.co.in is an unrelated Kerala firm.

## Venus Infrastructure & Developers
- Official site venusinfra.in (SSR). venusinfra.com is a parked lander. 6 current projects (Universe, Goodwill Tower GIFT, Stratum, Planet, Deshna, Pashmina) with RERA where shown; 22 Ahmedabad completed projects from /projects/completed (year+locality). Excluded Venus Pahel Phase I/II (Vadodara). No coordinates on pages.

## Saanvi Nirman
- saanvinirman.com (WordPress; listings JS-loaded). Project list obtained from site's WP REST API (/wp-json/wp/v2/saanvi-project, /skydeck_project): 10 + 5 projects; each project page read (RERA, status, units, map embed). Skydeck pages have no map embed.

## Global fix (2026-12-12)
- Per coordinator: removed RERA numbers that appear on more than one project page (Gala Goldcrest / Gala Eternia shared RAA00144/140917).

## Samatva Group
- samatvagroup.com (WP). 4 projects from projects page / homepage table (status, configs); project pages show addresses but no RERA text or map coords. Project-tree page is empty.

## Vishwanath Builders
- vishwanathbuilders.com (PHP; intermittent 504/409 rate-limit, needed retries with pauses). Ongoing/delivered pages: Sarathya West, Sanidhya, GIFT City, Samam, South Rayz, Shivranjani (manekbaug), North View, Sarathya (map embeds, RERA). Past series pages (Sharanam 1-12 + County, Shaligram 1-3, Ishaan 1-3, Vishwanath 1-3) with addresses, units, possession month. Sopan page has no facts -> skipped.

## A. Shridhar Group
- No official website found (ashridhar*.com/.in domains dead; shridhargroup.com parked). Used PropTech Pulse (aurumproptech.in) pages, a mirror of GujRERA filings, discovered via site: web searches; kept only projects whose RERA promoter is A Shridhar Infracon LLP / A Shridhar Buildcon / Shridhar partners. 9 projects. Kalrav Seasons (Kadi) not in Ahmedabad metro -> skipped. "Shridhar Industrial Park" (promoter Ambar Developers) excluded.

## Maruti Developers (Ahmedabad)
- Ambiguous: many unrelated "Maruti Developers" firms in Ahmedabad on directories; no official website found (marutidevelopers.in 403, others dead). Not recorded to avoid misattribution.

## Kavisha Group
- No working official website (kavishagroup.com dead; kavisha.in parked). 7 projects from aurumproptech.in RERA mirror where promoter is a Kavisha entity. KAVYAM (Bhumi Infra) excluded.

## Expansion
- Aaryan Group (aaryangroup.com) = industrial automation firm, not real estate -> skipped. aaryan.co.in dead.
- Applewoods (Sandesh Group): applewoods.co.in outdated (2017 disclaimer), several pages 403 (rate-limit). Township + 8 sub-projects, names only, status unknown.
- Avirat: aviratgroup.com is a hijacked shop domain -> skipped.
- Rajyash Group: rajyashgroup.com (WP, landmark CPT). 14 detailed + 7 name-only projects. Duplicate map pin (Rise/Reanand) and an off-location pin (Rajyash One) not used. Homepage says 90+ projects but only these are listed.
- Iscon Group: iscongroup.com (static). Ahmedabad projects only (Surat/Vadodara/Bhavnagar/Anand/Deesa/Rajkot/Mumbai excluded). 21 projects; pins used only where single and plausible. No RERA text on pages.
- Swagat Group: swagatgroup.in (static). 9 ongoing (several in Gandhinagar twin-city, included as metro) + 25 past projects. RERA numbers for Parishram/Baganville Ph1/Queensland Ph1 from aurumproptech mirror. Swagat Industrial & Logistics Park (Chhatral) excluded (outside metro).
- RERA-mirror expansion (aurumproptech.in pages found with site: web searches; only projects whose promoter/partner ties to the developer kept): Binori (10), Sangath IPL (4), Sangath/Manpasand (3), Navratna (2), Aaryan brand (8), Avirat (1), Siddhi/Aarohi (5), Shayona (5), Sankalp/Goenka (7), Parshwanath Corporation (2); Vandemataram Rameshwar added to A. Shridhar (promoter A Shridhar Infracon LLP).
- Checked and skipped: Dev Group (only Dev Aurum by Shridev Procon found; Dev Atelier/Dev Auram are other promoters), Pramukh (unrelated SPVs), Vandemataram brand (unrelated promoters), Sentosa (unrelated), Shaligram Group (Surat), Malabar Developers (Kerala), Earth Group (coal trader), Earth Infra (Kanpur), Iscon Infra (Lucknow), Siddhi Group site (Thane), Navratna site (coming soon), Sangath Buildcon site (coming soon).

## Final QA (2026-12-12)
- No RERA number appears on more than one record; no duplicated coordinates; all coords in Ahmedabad/Gandhinagar bounding box.
- Totals: 25 developer records, 408 project records (256 completed, 65 under construction, 10 upcoming, 77 unknown); 131 with RERA number; 76 with developer-published coordinates.
- Sources: developer sites for Shilp, Swati, Gala, Sheetal, Sun Builders, Venus, Saanvi, Samatva, Vishwanath, Applewoods, Rajyash, Iscon, Swagat; aurumproptech.in RERA mirror (type "directory") for A. Shridhar, Kavisha and 10 expansion groups.
