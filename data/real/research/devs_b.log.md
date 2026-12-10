# devs_b coverage log (developer portfolios, group B) — 2026-12-10

## Shilp Group
- shilp.co.in -> redirects to shilpgroup.com (React SPA, no server HTML). Data pulled from the site's own public JSON API (backend.shilpgroup.com/api/projects?type=residential|commercial|plots, /api/public/project-tree) found in the site JS bundle.
- 11 detailed projects (RERA, address, map ll= coords from embedded map URL); 42 additional names from Project Tree (year + locality only, status not stated -> unknown). plots API returned 0.

## Swati Procon
- swatiprocon.com (Reecosys template, server-rendered). 10 projects (2 ongoing/new, 8 completed) — all project pages read; coords from per-project Google Maps embed (!3d/!2d) in page data. Crimson page has no address/RERA.
