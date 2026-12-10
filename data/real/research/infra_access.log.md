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
