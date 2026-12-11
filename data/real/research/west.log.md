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
- Shela, Shilaj, South Bopal, Bopal, Ghuma, Thaltej: WebSearch "Shela new residential projects RERA number", "Shilaj new launch RERA PR/GJ/AHMEDABAD", "South Bopal residential project RERA developer", "housiey Shela", "squareyards Shela new launch", "Bopal new residential project 2026 RERA", "Ghuma residential project RERA housiey", "Thaltej luxury residential RERA new launch" -> housiey/squareyards/houssed/aurum pages parsed.
- Houssed locality "new-projects" index pages (one page each) used for discovery: shela, bopal, ghuma, thaltej, bodakdev, ambli, satellite, vastrapur, sola, godhavi, shantipura, makarba, sarkhej, hebatpur (south-bopal, prahlad-nagar, jodhpur, science-city, sg-highway, sindhu-bhavan-road slugs returned 0 links). Big-developer slugs filtered out; results whose locality was Nikol/Gota/Vaishnodevi (outside this workstream) dropped.
- Gujarati queries ("શેલા નવા રહેણાંક પ્રોજેક્ટ અમદાવાદ", "બોપલ નવો પ્રોજેક્ટ રેરા અમદાવાદ બિલ્ડર") returned only English listing index pages (houssed/squareyards/housiey) - no Gujarati news/developer pages surfaced.
- Prahlad Nagar, Jodhpur, Satellite, Science City, Godhavi/Shantipura, SG Highway commercial, Makarba/Sarkhej, Vastrapur/Iscon queries run. Houssed slugs with dots (prahlad.nagar, jodhpur.village, science.city, south.bopal, vejalpur) worked; sg.highway / sindhu.bhavan.road / iscon / commercial index URLs returned no links.
- Square Yards "new-launch-projects-in-<locality>" index pages (one page each) for shela, bopal, south-bopal, ghuma, thaltej, bodakdev, sarkhej, makarba, shilaj, science-city, sola, vastrapur, satellite, jodhpur, prahlad-nagar, sg-highway, ambli, shantipura (godhavi: 0). Results in Ambawadi/Memnagar/Bhadaj/Gurukul/Vaishnodevi/Naranpura/Khoraj dropped as outside workstream.
- Failure: houssed /commercial/ahmedabad/empire-group/the-empire-141454 had no project JSON-LD (skipped). Royal Square Science City (Square Yards) had no developer -> skipped. Aaryarath Vibgyor (no locality on page) skipped.
- Developer sites: WebSearch for official sites mostly returned portals only. Candidate domains were probed by curl and accepted ONLY when the fetched page contained the developer's own project names (content-verified). Verified & used: resset.in, rashmiengicon.com, sheladia.xyz (via sheladiaprojects.com redirect), sharanyagroup.com, binori.in, rajyashgroup.com (+regius/royceone subdomains), sahastragroup.in, consterarealty.com, aasthaagroup.com, mycoinfra.com, madhavgroupindia.com, triveniinfrabuild.com, aaryangroup.com, kalavgroup.com.
  - Rejected: theemberlynn.com (unrelated gambling content), aashkagroup.com (digital-marketing firm), sheladia.com (US engineering firm), sthapatyagroup.com (parked domain). JS-only / no data: elenzagroup.com, zadegroup.in, greenturban.in, shaligramgroup.com, ashima.in, kavisha.in.
  - News: Resset 'Evara' ANI/PNN press release (Tribune, 29 Nov 2025) used as secondary source.
- Data notes: rashmiengicon.com shows the same RERA code (RAA14591) for both Skyscape and Melliore -> Melliore rera left null. Rashmi Shela (Housiey) merged into Rashmi Riesen (identical specs/address). Evara unit count conflict (developer 46 vs RERA mirror 21) -> null.
- Final (2026-12-11): 253 project + 14 developer records; 234 with RERA number; 196 with coordinates (listing_map or developer_map_link); 29 projects with a developer-page source.
