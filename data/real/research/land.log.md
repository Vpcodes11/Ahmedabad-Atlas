# Land workstream coverage log (retrieved 2026-12-10)

## Queries run (WebSearch)
- AMC e-auction plots TP scheme final plot upset price per sq m Ahmedabad
- deshgujarat AMC plot auction upset price per sq m Thaltej Bodakdev 2026
- AMC e-auction plots results highest bid per sq m Ahmedabad 2026
- AMC auction plots Sindhu Bhavan Road upset price per square metre final plot
- ahmedabadcity.gov.in estate department e-auction plots sale TP scheme final plot pdf
- AMC January 2026 auction 11 plots Rs 916 crore (no plot-level source found)
- AMC October 2026 e-auction plots sold results (only DeshGujarat 17 Oct 2026 found)

## Sources read and used
- DeshGujarat AMC/AUDA auction articles (18 articles, 2024-06 to 2026-10): plot tables with TP/FP, area, base/upset rate, results.
- Gujarat Samachar English (2 articles), Construction World (2), Constro Facilitator (1), Vibes of India (1), PropNewsTime (2), Aurum PropTech (1).
- AUDA official e-auction notice https://auda.org.in/uploads/Tender/85.pdf (7 plots, Feb 2025, with Google-map coordinates printed).
- GIDC e-auction listing page https://gidc.gujarat.gov.in/Pages/Contents/e-auction -> Ahmedabad-1, Ahmedabad-2, Gandhinagar region notices 2021-2026 (official PDFs with lat/long).

## Modelling decisions
- One land record per plot (TP+FP or estate+plot no.). Re-listings of same plot in later rounds are recorded in notes, primary fields = latest listing.
- price_value = upset/base price; final bids/sale totals are in notes with status "sold" where a sale was reported.
- Where news gives conflicting area/buyer/total, all versions noted.
- GIDC coordinates printed in DMS were converted to decimal (no estimation). One Chharodi plot (88) had an obviously wrong printed latitude in the 2025 notice; 2021 notice coordinates used instead.

## Skipped / failures
- ahmedabadcity.gov.in (AMC official site): connection failed via curl (HTTP 000) - AMC official auction notices not read; AMC data is from news.
- GIDC Bhiloda (Aravalli), Shinavada, Talod plots skipped (outside Ahmedabad region). GIDC industrial sheds and commercial shop skipped (built units, not land).
- AMC Jan 2026 11-plot auction (Rs 916.3 crore) - no plot-level source found.
- AMC Oct 27-28 2026 (11 plots) results - not found.

## Session 2 (resumed after usage-limit reset, 2026-12-10/12)
- AUDA tender PDFs: probed https://auda.org.in/uploads/Tender/{60..140}.pdf (official site; listing page is dynamic). Used: 85.pdf (Feb 2025, 7 plots), 104.pdf (Sep-Oct 2026 RFP, 16 plots with Google-map coordinates), 98.pdf (Feb 2026, 40 sub-plots on TPS 47 Motera-Koteshwar FP 55/1 & 55/2, Gujarati). 78/79 = corrigenda (dates only); 73/95 = short notices without plot tables; others = parking/advertising/shop tenders (skipped). AUDA Feb 2025 FP 278/292 merged into 2026 records (no duplicates).
- AUDA Oct 2026 results merged from DeshGujarat + Aurum PropTech (Thaltej FP 263, Bopal FP 268, Kathwada FP 92 sold).
- GIDC allotment price page https://gidc.gujarat.gov.in/allotmentprice (FY 2026-27): 34 market_obs (Ahmedabad district 21 estates, Gandhinagar 7, Chhatral/Kalol, housing sectors Naroda/Hanspura/Gandhinagar/Chhatral). DeshGujarat 15 Aug 2026 added as corroboration.
- GIDC Sanand-II hotel plot SM-39/5 result: Lokmat Times/ANI 27 Feb 2026 (allotted after 22 Dec 2025 e-auction; price not published).
- AMC: Gujarat Samachar 22-plot list (Mar/Jun 2024) merged into existing records; PropNewsTime/Vibes of India/Construction World 2024 results added (Jan 2024 Rajpath Club plot, Nov 2024 Makarba/Nikol/Motera).
- GUDA: only Construction World Aug 2022 (Kudasan/Sargasan/Vavol base rates) found; no official GUDA notices located.
- Dholera: DeshGujarat 30 Nov 2023 (TP 2A FP 297 Part auction result, no price). dholera.gujarat.gov.in FAQ blocked (CloudFront error). No official DICDL allotment-rate schedule found.
- GIFT City: pricing policy PDF read (no rates); DR base price/record rates from Construction World (2023) as market_obs; Yogi Construction 9,400 sq m DR tender as land record (price null, DR per sq ft in notes). Riverfront Sep 2024 auction from Aurum PropTech.
- Developer plotted schemes: housing.com returned HTTP 406 "Request Blocked" (bot protection) - not bypassed. Added 2 schemes from news (Aaiji Residency 477 Dholera; Arvind SmartSpaces 150-acre Sanand-Nalsarovar). No per-plot developer prices obtained.
- Jantri: Gujarat Samachar article gives only vague proposed ranges with ambiguous units - not recorded as market_obs.
- No individual owner names recorded; buyer names recorded only for companies/trusts/institutions named in news.
