# West / South-West Ahmedabad sweep — coverage log (2026-12-10)

## Method
- Discovery: WebSearch (English + Gujarati queries) per locality. DuckDuckGo/Bing HTML via curl blocked (captcha/empty) -> WebSearch tool only.
- Verification: individual project pages fetched with curl and parsed (JSON-LD + visible text):
  - housiey.com project pages (listing) - JSON-LD RealEstateListing (RERA no, possession, towers, floors, land parcel, price).
  - squareyards.com project pages (listing) - JSON-LD ApartmentComplex incl. geo + Google Maps `?q=lat,lng` link -> geo_method listing_map.
  - houssed.com project pages (listing) - Google Maps embed (!2d lng !3d lat) -> listing_map.
  - aurumproptech.in/pulse/rera pages (RERA data mirror; type directory) - promoter, address with TP/FP, approval & end dates, units.
- housing.com: blocked ("Request Blocked" security page) -> names seen in search URLs only used as leads, never as sources.
- gujrera.gujarat.gov.in: not attempted (instructed unreachable).
- Dedup: by normalized name and by RERA core id (e.g. MAA16380).

## Localities / queries
