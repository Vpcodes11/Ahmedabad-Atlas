# Commercial / office / retail / mixed-use / industrial research log (2026-12-10)

## GIFT City (official)
- https://www.giftgujarat.in/occupancy-details — page is client-rendered (Next.js); data comes from public API used by that page:
  - https://api.giftgujarat.in/api/addBuilding/occupancy-allbuilding (71 buildings: name, plot/footprint, block, zone, type, status, development rights)
  - https://api.giftgujarat.in/api/addBuilding/occupancy-allbuilding-new (13 buildings with unit occupancy stats)
  - https://api.giftgujarat.in/api/addDevelopers/occupancy-alldeveloper (developer names; contact fields contain placeholder emails/phones like yopmail/0123456789 and personal contact names -> NOT used)
- Wrote 71 project records (includes GIFT residential buildings since source covers all GIFT buildings; category set from source buildingType).
- Development rights value copied as stated; unit not given on source.
- Many entries have address field = building name only -> address null.

## Warehousing / industrial parks
- IndoSpace https://www.indospace.in/gujarat/ -> Bavla park (added, coords from embed). Becharaji park is in Surendranagar district (Dasada taluka) -> out of region, skipped.
- ESR https://in.esr.com/ahmedabad-industrial-area -> ESR Sanand, ESR Jalisana (added; no coords on pages).
- Horizon Industrial Parks https://www.hiparks.com/gujarat -> page mentions "Horizon Industrial Park Bhayala" but park cards load via JS; no stats. horizonindustrialparks.com is a parked GoDaddy page. WebFetch needed approval (unanswered) -> not used.
- Welspun One /parks: no Gujarat parks.

## GIDC (gidc.gujarat.gov.in)
- FAILED: site WAF returns "Web Page Blocked" to this environment's IP. Not bypassed (UA change denied by auto-mode). dcmsme.gov.in district profile PDF: connection timeout / robots unreachable.
- gidb.org (Gujarat Infrastructure Development Board) TLS self-signed cert via curl.

## Goyal & Co (goyalco.com)
- /project/commercial/ embedded JSON lists 13 Ahmedabad commercial projects with status (Ongoing/SoldOut/Completed). Detail pages exist only for Titanium World Tower, Titanium Business Park (RERA + map embed coords). Titanium Tech Park is in Whitefield, Bengaluru -> skipped.
## HN Safal (hnsafal.com)
- /projects-all/?type[0]=Commercial -> 20 property pages parsed. Skipped Marigold (residential, Gala JV, in devs_b) and Sobo Center (in devs_b as Gala SoBo Center).
- Many pages share identical RERA numbers (CAA11833/230523 on 4 Mondeal pages; CAA03370/050918 on Jai Hind + Sumel 9) -> not attributed. AG/... numbers are agent-format -> not recorded.
- Coordinates from 'View Location' maps.app.goo.gl links resolved (redirect URL contains !3d/!4d or search lat,lng). Links resolving to unrelated businesses (Sumel 7, Sumel IV) -> withheld. Common link xT1w6GevgssJToc39 (Olive Greens) on every page ignored.
- Titanium City Center & Mondeal Square merged (listed by both Goyal & HN Safal).
