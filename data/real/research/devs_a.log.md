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
