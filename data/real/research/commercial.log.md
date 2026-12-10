# Commercial / office / retail / mixed-use / industrial research log (2026-12-10)

## GIFT City (official)
- https://www.giftgujarat.in/occupancy-details — page is client-rendered (Next.js); data comes from public API used by that page:
  - https://api.giftgujarat.in/api/addBuilding/occupancy-allbuilding (71 buildings: name, plot/footprint, block, zone, type, status, development rights)
  - https://api.giftgujarat.in/api/addBuilding/occupancy-allbuilding-new (13 buildings with unit occupancy stats)
  - https://api.giftgujarat.in/api/addDevelopers/occupancy-alldeveloper (developer names; contact fields contain placeholder emails/phones like yopmail/0123456789 and personal contact names -> NOT used)
- Wrote 71 project records (includes GIFT residential buildings since source covers all GIFT buildings; category set from source buildingType).
- Development rights value copied as stated; unit not given on source.
- Many entries have address field = building name only -> address null.
