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
