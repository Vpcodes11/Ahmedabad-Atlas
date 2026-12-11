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
