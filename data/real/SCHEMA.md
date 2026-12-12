# Research record schema (JSONL — one JSON object per line, append as you go)

Every record MUST carry `sources` (≥1) — URL actually fetched/read, with the fields that source supports.
Never invent, estimate or "fill in" a value. Omit unknown fields or use null. Dates exactly as stated ("2027-12", "2026-03-31", "Dec 2027").

## project
{"record_type":"project","name":"","alt_names":[],"developer":"","category":"residential|commercial|mixed_use|industrial|plotted|other",
 "rera_number":"PR/GJ/AHMEDABAD/...|null","status":"completed|under_construction|upcoming|unknown","status_as_stated":"e.g. Ready to move",
 "address":"","locality":"","pin_code":"",
 "lat":null,"lon":null,"geo_method":"developer_map_link|official_map|listing_map|none","geo_evidence":"the URL/link containing the coordinates",
 "launch_date":null,"expected_completion":null,"possession_date":null,"registration_date":null,
 "towers":null,"floors":null,"total_units":null,"configurations":["3 BHK"],"carpet_area_text":null,"land_area_text":null,
 "amenities":["short labels only"],
 "price_min_inr":null,"price_max_inr":null,"price_text":null,"price_per_sqft":null,"price_basis":"carpet|super_builtup|builtup|unknown","price_observed_on":"YYYY-MM-DD",
 "website":"","phone":"","email":"","sales_office_address":"",
 "sources":[{"url":"","name":"site name","type":"regulator|developer|news|listing|directory|other","retrieved":"2026-12-10","fields":["name","rera_number","address"]}],
 "notes":""}

## developer
{"record_type":"developer","name":"","website":"","phone":"","email":"","office_address":"","sources":[...]}

## land  (only real, publicly published opportunities, e.g. official plot auctions/allotments, developer plotted schemes)
{"record_type":"land","title":"","issuer":"","village":"","locality":"","tp_scheme":"","final_plot_no":"","original_plot_no":"","survey_no":"","block_no":"",
 "area_value":null,"area_unit":"sqm|sqyd|sqft|acre|hectare","land_use":"residential|commercial|industrial|agricultural|mixed|institutional|unknown",
 "price_value":null,"price_unit":"total|per_sqm|per_sqyd|per_sqft","price_kind":"upset_price|asking|reserve|allotment_rate","status":"available|auction_scheduled|sold|unknown","event_date":null,
 "lat":null,"lon":null,"geo_method":"official_map|none","sources":[...],"notes":""}

## market_obs  (published statistics; keep the exact geography & definition)
{"record_type":"market_obs","geography":"Ahmedabad city|Ahmedabad MMR|<locality>","metric":"e.g. residential launches (units)","value":0,"unit":"units|INR per sqft|%","period":"2024 Q3|2023","definition":"as stated","publisher":"ANAROCK","published":"YYYY-MM-DD","sources":[...]}

## infra
{"record_type":"infra","name":"","kind":"metro_line|metro_station|road|bridge|rail|airport|industrial_estate|business_park|other","status":"proposed|approved|under_construction|operational|cancelled|unknown","status_as_of":"YYYY-MM-DD","details":"","locality":"","sources":[...]}

## Rules
- Facts only; do not copy marketing descriptions, long text or photos. Short factual labels are fine.
- Listing portals and RERA mirrors are NOT used. Before using any source, read its robots.txt AND its terms of use; skip it if either forbids automated access, extraction or republishing, or blocks AI crawlers. Domains already excluded are in config/source_policy.json. Prefer developer/official pages.
- Coordinates ONLY if a page literally contains them (Google Maps link with @lat,lng / ?q=lat,lng / ll=, embedded map). Otherwise lat/lon null, geo_method "none".
- Do not use login, CAPTCHA, paywall bypasses.
- Append each record to your JSONL file immediately after you verify it (checkpointing).
- Keep a coverage log (markdown) of queries run, sources tried, failures and why.
