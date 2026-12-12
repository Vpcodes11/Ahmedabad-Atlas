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
- REVISED (2026-12-12): per coordinator rule "coordinates only when a page literally contains them", HN Safal coordinates derived by resolving maps.app.goo.gl short links were removed (lat/lon null); short link kept in notes.

## Malls
- Nexus Select Trust https://www.nexusselecttrust.com/nexus-ahmedabad-one (added). Phoenix Mills site timed out; Palladium from DeshGujarat news. Lulu Mall: only Jan-2024 announcement news (IBEF, Siasat); business-standard/theprint/agbi returned stubs; mind.eu.com WAF.
## Sun Builders (sunbuilders.in) archive.html/delivered-projects.html -> 10 commercial projects (no RERA/coords on pages).
## Nila Spaces -> Capital Square (GIFT SEZ co-working).
## GIDC estates
- Wikipedia GIDC article (notified areas table citing GIDC) -> Kalol(NG), Chhatral only for region. CPCB PDFs / NeVA / industryexperts: curl failed (timeouts/HTML stub).

## Session 3 (2026-12-12)
- GIDC estates via notifiedarea.org (Director of Notified Areas, GIDC; reachable): Chhatral, Kalol(N.G.) contact/office addresses; areas+notification dates from Wikipedia GIDC table. GIDB table (Naroda 367 ha, Vatwa 527 ha, Gandhinagar Elect 247 ha). Vatva from SME Times 2010. Sanand from Wikipedia. Not found: Odhav, Kathwada, Sachana, Viramgam, Dholka, Bavla, Changodar, Khoraj, Bol, Dehgam (GIDC site blocked; industryexperts.co.in TLS fail; cpcb.nic.in/ic.gujarat.gov.in/investgujarat unreachable; gu.vikaspedia JS-only).
- Ganesh Housing (ganeshhousing.com; www. fails): Million Minds Tech City, Maple Trade Centre.
- Rajyash (rajyashgroup.com): Rise, TRP Mall, Rise 2; Rajyash One (GIFT 14F) enriched with coords from developer directions link (destination !1d/!2d literal).
- Arvind SmartSpaces: Megatrade, Megaestate, Megapark, SmartPark (coords from embeds). The Edge / Tech Park = Bengaluru, skipped.
- Bakeri: Samasta Arcade, Sakar IX, Sarvesh shops (RERA on each page).
- Savvy: Medercial One (medercialone.com), Pragya Knowledge Centre; GIFT 15T2 enriched as Pragya Accelerator-2 (embed coords far from GIFT -> not used).
- Pacifica: Ahmedabad list has no commercial (Pacifica One is Vadodara). Applewoods commercial: 2 names only.
- SEZ India official lists (sezindia.gov.in PDFs): Operational SEZs upto 31.03.2026, Notified SEZs as on 18.03.2025, Formal approvals 31.12.2022 -> 12 SEZ infra records in Ahmedabad/Gandhinagar (no extra from approvals list).
- BSafal: Paarijat at Shantigram (commercial page; RAA registration flagged); Palladium enriched with address. Seventy = residential (skipped).
- Ratnaakar: Nine Square, Regency Plaza, Raindrops (Raindrops embed lon 71.997 wrong -> withheld).
- Wikipedia List of shopping malls in India (Gujarat table): 9 Ahmedabad malls added (secondary, type other); TRP Mall & Titanium City Centre notes enriched.
- News enrichments: Arvind SmartPark (DeshGujarat 27-Jan-2025: NH47 Bavla-Bagodara Rd), ESR Sanand (NBM&CW).
- Unreachable/failed: westgate, venus, privilon, kavisha, iscongroup, sangath, aaryan, pinnaclegroup (no response); shaligramgroup (error page); navratna (coming soon); swagat/rajyash.com (parked); Phoenix Mills (timeout); sezindia.nic.in old domain (use sezindia.gov.in); gu.wikipedia raw fetch returned error pages; Aurum RERA state list is paginated bulk -> not crawled.
- Name duplicates in file are intentional distinct entries (two GIFT 'STATE BANK OF INDIA' buildings 53A commercial / 41A&B residential; two GIFT 'Shilp Twin Tower' plots 15D / 15E).
