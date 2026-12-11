# Market observations — coverage log

Started 2026-12-10. Records in market.jsonl (record_type market_obs).

## Queries / sources
- Knight Frank research listing https://www.knightfrank.co.in/research (curl OK). Downloaded & parsed India Real Estate reports: H2 2024, Q1 2025, H1 2025, Q3 2025, H2 2025, Q1 2026, H1 2026, Q3 2026. Ahmedabad market summaries, micro-market health, select-location price ranges, office summary, vacancy chart (H1 2016–H2 2024 data labels).
  - Note: KF H1 2026 report restates Ahmedabad avg price at INR 4,826/sqft (H1 2026) and 4,794 (2025) vs 3,120–3,197 in the H2 2025 report; 2025 sales restated 18,462 vs 18,752. Both recorded as stated.
  - H1 2026 publication date taken as "2026-07" (PDF creation 2026-07-08; landing page only dated latest edition).
  - Q3 2025 report sales table header misprints quarter labels (Q4 2023, Q1 2024, Q2 2024, Q3 2025); quarterly values taken from correctly labelled later reports.
- Knight Frank older reports via content.knightfrank.com: H1 2021, H2 2021 (incl. launches/sales chart data labels H1 2015–H1 2021), H1 2022, H1 2023, H2 2023, H1 2024. Downloaded but not yet parsed: H1 2015, H2 2018, H2 2019, H1 2020, H2 2020. H2 2022 PDF not found (knightfrank.com aspx 404).
- RBI HPI: rbi.org.in press releases readable but no city table in HTML; rbidocs.rbi.org.in PDFs return a bot-challenge page via curl, WebFetch permission not granted -> no RBI HPI Ahmedabad values collected.
- NHB RESIDEX: nhb.org.in behind Cloudflare for curl; WebFetch of Sep-25 national press release gave only Ahmedabad 6.0% annual change. RESIDEX index values captured as quoted in Cushman & Wakefield MarketBeats.
- PropEquity (tier-II reports, via PTI in Outlook Business/Daily Excelsior/Deccan Herald/Business Standard): Ahmedabad sales units/values 2021-22, 2023-2025.
- PropTiger (Outlook Business, Business Today, DT Next): annual sales 2019-2023, launches 2019-2021, supply 2022-23, Q1 2024, Q3 2025 price.
- Housing.com News: curl gets 406; read 3 articles via WebFetch (pages undated, data provider not named).
- Cushman & Wakefield Ahmedabad MarketBeat page lists PDFs (residential Q2'25-Q3'26, office Q3'25-Q3'26): parsed submarket capital values/rents, office submarket inventory/vacancy/rent/absorption. Office PBD rows missing from text extraction for Q3'25, Q4'25, Q1'26.
- Registrations: Vibes of India / PropNewsTime (FY2025-26 Ahmedabad 3,76,859 documents, Rs 4,379.51 cr); document values FY18/FY21/FY23.
- CREDAI-Colliers-Liases Foras Housing Price-Tracker PDFs (credai.org/knowledge-center/credai-reports/reports/N.pdf, N=1..80 probed): Ahmedabad carpet-area avg price Q1'22, Q1'23–Q4'23, Q1'24, Q2'24, Q4'24 (+ unsold-share). Q3'24 and 2025 trackers not found at sequential numbers.
- ANAROCK: Ahmedabad figures via press (RealtynMore 2019 & 2024, Sakshi Post 2024, Bizz Buzz Q3 2024). anarock.com not crawled for PDFs.
- CREDAI–CRE Matrix (GeoSquare, PropertyWala): H1 2025 office & residential.
- NHB RESIDEX YoY % via WebFetch of nhb.org.in press releases (Dec-22, Mar-25, Sep-25, Dec-25) and press (BS/Outlook) for 2018, FY22, FY23, FY24 Q1, FY26 Q1.
- RBI HPI: only one Ahmedabad figure (Q2 2020-21 +9% YoY via Business Standard). RBI DBIE / rbidocs PDFs not accessible.
- CBRE: mktgdocs.cbre.com returns HTML to curl; one Market Monitor PDF (Q4 2024, via scai.in) has Ahmedabad only on an infographic map with ambiguous labels -> not recorded.
- JLL / Colliers (standalone Ahmedabad data): none found.
- Blocked/failed: housing.com (406 to curl; 3 pages via WebFetch), dnaindia/zeebiz/rprealtyplus (403), westerntimesnews (403), inkl (403).
- Cleanup: removed 1 duplicate NHB record and 1 undated PropTiger 'Monthly Watch' record. Final: 709 records.
