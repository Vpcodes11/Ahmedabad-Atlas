# Real-data acquisition pipeline

```
research agents / editors ──► data/real/research/*.jsonl   (one fact-bearing record per line, every record cites URLs)
                               │   schema & rules: data/real/SCHEMA.md
                               ▼
scripts/ingest/normalize.mjs   validate → normalise (developers, localities incl. Gujarati spellings, dates with precision,
                               ₹ lakh/crore, BHK configs, statuses) → dedupe (RERA no. → name+developer → fuzzy name+locality;
                               separate RERA numbers = separate phases) → field-level merge by source priority
                               (regulator/official > developer > news/research > listing > directory), conflicts recorded,
                               original values preserved                                    → data/real/normalized/*.json
                               ▼
scripts/ingest/geocode.mjs     developer map pin / official map → Plus Code in published address (decoded locally)
                               → OSM feature with matching name (≤8 km from stated locality) → address match (≤5 km)
                               → locality reference point (labelled "area-level") → unverified (not published)
                               Nominatim ≤1 req/s, cached in data/real/cache (resumable)
                               ▼
scripts/ingest/load.mjs        idempotent upserts by ingest_key; never overwrites higher-verified records (queues a conflict
                               for review); dated price observations & status history (never deleted); AUDA TP list;
                               market statistics (ranges kept as ranges); infra status updates matched to OSM features;
                               superseded pipeline rows archived; demo data archived once genuine data exists
scripts/ingest/run.mjs         orchestrator with checkpoint (data/real/state.json)
scripts/ingest/check-sources.mjs  weekly freshness check of every cited URL; changed pages queue affected records for re-verification
scripts/ingest/report.mjs      docs/COVERAGE_REPORT.md
config/schedules.json + .github/workflows/data-refresh.yml   weekly/quarterly jobs (needs DATABASE_URL_OWNER secret)
```

Deployment: `npm run start:prod` (bootstrap) runs `load.mjs` on boot; it is skipped when the committed dataset hash is unchanged.

## Confidence model
- Record class (`verification`): officially_verified only when the RERA number comes from a regulator page; developer_reported when the best source is the developer; market_reported for press/listings.
- Field level: `field_sources` stores url/name/type/retrieval date for each field; `conflicts` lists disagreeing values with their sources and why one was shown.
- Location: `geocode_accuracy` ∈ exact_building, project_site, approximate_address, locality, unverified, with `geocode_source` and `geocode_note` (evidence).
- Prices older than 180 days are shown as potentially outdated.

## Adding research
Append JSONL records following `data/real/SCHEMA.md` (or use Admin → Import for spreadsheets), then `node scripts/ingest/run.mjs`.
Research agents can be re-run per workstream (developer portfolios, locality sweeps, commercial, land, market reports, infrastructure); their logs (`*.log.md`) record queries, sources and failures to avoid repeating work.

## Source policy
`config/source_policy.json` lists domains whose terms of use or robots.txt forbid automated collection or republishing. `normalize.mjs` drops their sources and clears any project field only they supported; `load.mjs` deletes their prices and stale records; `scripts/ingest/apply-policy.mjs` strips them from the committed research files (originals go to the gitignored `data/real/quarantine/`). Reviewed 2026-12-12: SquareYards and the Aurum PropTech Pulse GujRERA mirror (terms prohibit extraction), Housiey and HomeBazaar (robots.txt blocks AI crawlers), and Houssed and PropertyWala (portal compilations, permission unconfirmed) are excluded. Removing a domain from the list re-enables it on the next run, but do that only with the owner's written permission.

## What is deliberately not automated
Gujarat RERA search (login/CAPTCHA), AnyROR (CAPTCHA), bulk collection from listing portals (terms), paywalled research. Discovery of new projects still needs research runs; verification of existing ones is automated by the freshness checker.
