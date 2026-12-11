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
