# Ahmedabad Atlas — import field guide

All imports: **Admin → Import → choose target → Validate & preview → Commit**. Nothing is published until you commit, and each row is validated separately.

## Common rules
- Dates: `YYYY-MM-DD` (Excel date cells are converted).
- Coordinates: WGS84 decimal degrees (`lon` 68–98, `lat` 6–37).
- Lists (`configurations`, `amenities`): separate with `|`.
- `verification`: `officially_verified | developer_reported | market_reported | user_submitted | estimated | unavailable`
- `confidence`: `high | medium | low`
- `source_code`: a code from the source register (`/api/sources`), e.g. `gujrera`, `auda`, `osm`, `amc`.
- **Overwrite protection:** if a row matches an existing record that has a *higher* verification class, the row is NOT applied. It goes to the Review queue as a conflict.
- **Duplicates:** projects match on `rera_number`, or on the same name within 400 m. Land matches on `survey_no` + `village`, or on `final_plot_no` + `tp_scheme`. Developers match on name or slug.
- New records default to `visibility=draft`. Set `public` only when they have been checked.

## projects
Required: `name, category, lon, lat`. `category`: residential, commercial, mixed_use, industrial, plotted, other. `status`: completed, under_construction, upcoming, delayed, stalled, inactive, unknown. Set `status_verified=true` only when delayed/stalled status comes from an authoritative source; only then is the marker shown red.
GeoJSON/KML: a Polygon geometry becomes the project footprint. Points become `lon`/`lat`.

## land
Requires `lon`/`lat` or a polygon geometry (GeoJSON/KML). Area is computed from the polygon when `area_sqm` is blank. The listing fields (`listing_status, asking_price, rate, rate_unit`) create a listing record. Contact fields must be **published business contacts only**.

## price_observations
`project_rera_or_slug` links to a project. `price_kind`: asking, transaction, launch, rental, maintenance, other_charge. **`area_basis` is mandatory for meaningful rates** (carpet, builtup, super_builtup, plot). Rates on different bases are never averaged.

## inventory_observations
`inventory_kind` must be one of `advertised_availability`, `developer_reported_bookings` or `registered_sales`. These are stored and displayed separately.

## boundaries (GeoJSON/KML)
Polygon features with properties `name`, `kind` (ward, zone, municipal_limit, planning_authority, tp_scheme, dp_zone, village, other), and optionally `code`, `jurisdiction`, `source_url`, `source_published_on`, `verification`.
