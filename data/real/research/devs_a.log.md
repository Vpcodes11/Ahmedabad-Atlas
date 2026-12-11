# devs_a coverage log (developer portfolios, group A) — 2026-12-10

Method: direct HTTP fetch (curl via proxy) of developer sites + HTML parsing; WebSearch for gaps.

## Adani Realty — DONE
- Pages: https://www.adanirealty.com (nav), /property-in-ahmedabad?type=residential|commercial, /completed-projects, /contact-us, 36 project pages under /residential-projects/ahmedabad/* and /commercial-projects/ahmedabad/*, /township/shantigram-ahmedabad.
- Status taken from site nav grouping (Under Construction / Ready to Move / Completed). Ready to Move mapped to status "completed" with status_as_stated "Ready to Move".
- Coordinates from per-project Google Maps embed (!2d lon !3d lat) in the Location section. A site-wide "AMOGHA" place link appears on every page and was ignored.
- The North Park: embed pin far from stated Shantigram address -> coordinates withheld.
- Amora and The Storeys Infinity pages show the identical RERA number (MAA16481) -> flagged in notes.
- No RERA shown on: Elysium Novus, Greenfield, The Storeys Golf Coast, Suryagram, Shoppers Plaza.

## Godrej Properties (Ahmedabad) — DONE (limited)
- Official site lists only 2 Ahmedabad projects now: Celeste at Godrej Garden City, Godrej Altus (Vastrapur). Coordinates from the page's Google Maps "destination=" link.
- Delivered-projects page is JS-rendered; legacy Garden City URLs 404 (tried ~15 slugs); greenglades landing page returns HTTP 500.
- Godrej Garden City past phases added from PropTech Pulse (aurumproptech.in) GujRERA mirror pages (type "directory"): Green Glades, Vananta, Vanaangan, Eden G and H. RERA promoter is Shree Siddhi Infrabuildcon LLP (Eden G&H description states JV with Godrej Properties Ltd).
- Aurum mirror land area figures carry no unit -> recorded "unit not stated".

## Shivalik Group — DONE
- Official: https://www.shivalikgroup.com/projects (13 current projects) + each /projects/<slug> page; contact page. Data read from Next.js page payload (status, area, price, short RERA ID).
- Site shows only short GujRERA IDs (e.g. CAA12514), not full numbers; Crown and Parklane show IDs/QR duplicated from Curv/SPlus (template errors) -> not recorded.
- No coordinates on any Shivalik page (Crown map is a text query only).
- No completed-projects page on the site -> past projects taken from PropTech Pulse (aurumproptech.in) GujRERA mirror via WebSearch: Sharda Park View, Sharda Parkview 2, Shilp, Residences, Platinum, Legacy, Satyamev, Avenue, Enclave, Paradise (Paradise promoter differs; flagged). Excluded "Shivalik Homes" Randheja (promoter Shivalay Corporation, likely unrelated).
- Full RERA numbers for Wave, Présénte, Edge, Sharda Harmony taken from mirror (IDs match the official page where shown).
- Note: aurumproptech internal search API not used (blocked by permission check); only individual pages found via WebSearch.

## Goyal & Co. (Orchid / Riviera) — DONE
- Official: https://goyalco.com/project/residential/, /project/commercial/, /project/plotted-development/, /project/corporate-leasing/, /rera/ (contacts) + 41 project pages; 35 Ahmedabad-metro projects kept (Bengaluru projects excluded: Orchid South Park, Orchid Nirvana 1/2.0/3.0/Annex, Summers, Titanium Tech Park, etc.).
- Each page has RERA No., status + two timeline dates (recorded as notes; 2nd date as expected_completion), address line, Google Maps embed (!2d/!3d) -> coordinates.
- Coordinates withheld for Sky Villa (embed = generic "Khadiya, Shela") and Commerce House-8 (generic "Prahlad Nagar").
- Plotted schemes (Green Valley Goraj, Apple Valley Modasar, Roseville Kuvar, Silver Woods Kundal) and Orchid Industrial Park (Changodar) show no RERA number.
- Areas are "Indicative Super Built-Up" per page (not carpet) - recorded in carpet_area_text with that label.

## HN Safal (Safal Group, Ahmedabad) — DONE
- Note: www.safalgroup.com is an unrelated Kenyan steel company; HN Safal's site is https://www.hnsafal.com.
- Enumerated 63 URLs from https://www.hnsafal.com/properties-sitemap.xml; 44 new Ahmedabad-metro records; Bengaluru pages (Orchid Nirvana 2.0/3.0, Titanium Tech Park) skipped.
- 16 projects already recorded under Goyal & Co. (Orchid/Riviera/Sky Villa/Titanium World Tower JV projects) were NOT duplicated; HN Safal page added as a second source + note on those records (Sky Villa got coordinates from HN Safal link).
- RERA numbers on HN Safal pages are often wrong: same number repeated across unrelated pages (CAA11833 on 4 Mondeal pages, MAA00259, CAA00003, CAA03370, MAA06586 on Sumel 11), agent registrations (AG/...) shown as RERA, "null" numbers. Any number appearing on >1 page or not PR/... was dropped and noted.
- Coordinates: "View Location" maps.app.goo.gl short links resolved (HTTP redirect only) to Google Maps URLs; pin taken from !3d/!4d or /search/lat,lng. A link shared by 42 pages (office) ignored. Withheld where the pin was an unrelated business/town/other city (Sumel 7, Sumel Business Park IV, Sundervan, The Park).

## B Safal — DONE
- Official: https://bsafal.com/ahmedabad/, /weekend-home/, project pages (paarijat-eros, privilon-ahmedabad, project-paarijat-eclat, project-seventy, project-glade-one, project-palladium, rethal-greens-2-0, sanctuary-at-rethal-greens, sarovan-safal, bsafal_niwa), /contact/. /archives/ is image-only (no text). 10 project records.
- Paarijat at Shantigram = Adani "Paarijat" (same RERA) -> merged into the Adani record as alt name + source.
- MYSA resort, Tabebuia (F&B), US/Surat/Mumbai projects excluded. No coordinates on any page. MAA01158 RERA appears on Privilon, Paarijat Éclat (same site) and wrongly on a New York page.

## Pacifica Companies — DONE
- Official: https://pacificacompanies.co.in nav menu (Residential > Ahmedabad; Plotted > Ahmedabad) + 10 Ahmedabad project pages. Vadodara/Chennai/Bengaluru/Hyderabad projects excluded; Courtyard by Marriott (hotel) excluded.
- RERA mostly shown in short form next to QR (e.g. MAA17434/081026/311231) -> kept in notes; only Reflections shows full number.
- Coordinates from embeds; withheld for Green Acres (generic garden) and La Habitat (road).
- Project pages give no street address (only HQ address in footer).

## Arvind SmartSpaces — DONE
- Official: /location/properties-in-ahmedabad/ (33 project URLs incl. other cities), 19 Ahmedabad-metro project pages (status, location, total area, starting price, RERA where printed, map embed), /contact/ (site addresses), homepage link labels for configuration.
- RERA printed only on Aavishkaar, Forreste (2 nos.), Iconia, Uplands (2 nos.); others likely in images/QR - left null.
- Coordinates withheld for Uplands 3.0 (embed duplicates Uplands 2.0); Sensora has no embed.

## Bakeri Group — DONE (partial for GIFT City)
- Official: https://www.bakeri.com/project/ (lists all projects), 12 project pages, /contact/. Records: Sakar-IX, Samasta Arcade, Sansita Pratham, Sarovar, Sarvesh (residential+commercial pages merged; same RERA), Sujal, Serenity Meadows/Proximus/Pastures, Sylvan Golf. Swara (Baroda) excluded.
- Stella (GIFT City) microsite stella.bakeri.com: curl returned nothing and WebFetch permission timed out -> not recorded. /bakeri-gift-city/ page has no project facts.
- No coordinates on Bakeri pages. No completed-projects list on site (older Bakeri projects not published).

## Savvy Group (Savvy Infrastructures) — DONE
- savvyinfra.com redirects to https://savvygroup.in (406 for plain curl UA; browser UA works). /our-projects/ lists Ongoing/Completed by type & city.
- Microsites used: savvygroup.in/savvy-marina/ (RERA, address), savvykensville.com (site address, 900 acres), medercialone.com (address), flexonegiftcity.com (G+20, GDA), pragya-accelerator page (address; map pin inconsistent -> withheld). savvymassimo.in JS-only.
- Oryx, Pragya 1, Pragya 2, Pragya Knowledge Centre, Medhaansh: name/status/city only. Mumbai project and sports/lifestyle clubs excluded.

## Ganesh Housing — DONE
- www.ganeshhousing.com does not resolve (curl 000); https://ganeshhousing.com works. Used homepage (ongoing + "Landmarks we created" timeline with units), sitemap.xml, 12 project pages, contact-us.
- RERA: RAA08770 printed on 4 pages (kept only for Malabar Exotica, flagged); MAA00012 on Maple Trade Centre & Maple Tree Garden Homes (adjacent, kept both, flagged); Retreat & County III show short IDs (notes).
- 9 older timeline-only projects (Sundarvan Epitome, Suyojan, Satva, Mahalaya 1/2, Shangrila 1/2, Maniratnam 1/2) recorded with name/year/units only, category "other" (type unverified; PDFs not read).
- Coordinates from each project page's Google Maps embed.

## Ratna Group — DONE
- ratnagroup.co.in redirects to https://ratnacorp.com. Pages: residential-properties.html, commercial-properties.html, leasing-opportunities.html, 7 project pages (rosedale, re45, trident-experia, montrose, glamouere, turquoise-greenz, turquoise-grandeure).
- Project pages show short RERA IDs only (notes), possession, towers, unit counts, map embeds (Rosedale pin inconsistent -> withheld).
- Listing cards carry names only in logo images; recorded only names confirmable from alt text / leasing page (Mantrix, Turquoise Dreamz/2/3/4, Artemus 2, Avion). Unnamed completed cards skipped (logo files re11, ratna-hightsreet, biz, r3s, trident-ela, buu, paradise).
- 11 archive projects (1996–2016) recorded with name, locality, timeline.
- Contact details for Ratna not captured (no contact page linked).

## Summary (final)
- 12 developer records, 251 project records (Adani 38, Godrej 6, Shivalik 23, Goyal & Co. 34, HN Safal 44, B Safal 10, Pacifica 10, Arvind 19, Bakeri 10, Savvy 11, Ganesh 21, Ratna 25).
- 109 with full RERA number; many others carry short RERA IDs in notes. 147 with coordinates (all developer map embeds/links; all inside Ahmedabad-metro bbox).
- Retrieval dates: Adani, Godrej, Shivalik, Goyal, HN Safal 2026-12-10; others 2026-12-11.
- Access failures: Gujarat RERA not used (per instructions); stella.bakeri.com (empty/WebFetch permission timeout); Godrej delivered list JS-only and legacy URLs 404/500; savvymassimo.in JS-only; aurumproptech search API not used (permission denied) - only individual pages via WebSearch.
