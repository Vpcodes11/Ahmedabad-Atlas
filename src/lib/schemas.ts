import { z } from 'zod';

const ver = z.enum(['officially_verified', 'developer_reported', 'market_reported', 'user_submitted', 'estimated', 'unavailable']);
const conf = z.enum(['high', 'medium', 'low']);
const optStr = (max = 500) => z.preprocess((v) => (v === '' || v == null ? null : String(v).trim()), z.string().max(max).nullable().optional());
const optNum = z.preprocess((v) => (v === '' || v == null ? null : Number(String(v).replace(/,/g, ''))), z.number().finite().nullable().optional());
const optInt = z.preprocess((v) => (v === '' || v == null ? null : Number(String(v).replace(/,/g, ''))), z.number().int().nonnegative().nullable().optional());
const optDate = z.preprocess((v) => {
  if (v === '' || v == null) return null;
  if (typeof v === 'number') return new Date(Math.round((v - 25569) * 86400 * 1000)).toISOString().slice(0, 10); // Excel serial
  return String(v).trim();
}, z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'date must be YYYY-MM-DD').nullable().optional());
const list = z.preprocess((v) => (Array.isArray(v) ? v : v == null || v === '' ? [] : String(v).split(/[|;]/).map((s) => s.trim()).filter(Boolean)), z.array(z.string().max(80)).max(60));
const bool = z.preprocess((v) => (typeof v === 'boolean' ? v : v == null || v === '' ? null : /^(1|true|yes|y)$/i.test(String(v))), z.boolean().nullable().optional());
const lon = z.preprocess((v) => Number(v), z.number().min(68).max(98, 'longitude outside India'));
const lat = z.preprocess((v) => Number(v), z.number().min(6).max(37, 'latitude outside India'));

export const Provenance = {
  source_code: optStr(40),
  source_url: z.preprocess((v) => (v === '' || v == null ? null : v), z.string().url().max(1000).nullable().optional()),
  source_published_on: optDate,
  retrieved_on: optDate,
  verification: ver.default('unavailable'),
  confidence: conf.default('low'),
};

export const ProjectInput = z.object({
  name: z.string().trim().min(2).max(200),
  developer_slug: optStr(120),
  category: z.enum(['residential', 'commercial', 'mixed_use', 'industrial', 'plotted', 'other']),
  status: z.enum(['completed', 'under_construction', 'upcoming', 'delayed', 'stalled', 'inactive', 'unknown']).default('unknown'),
  status_verified: bool,
  address: optStr(500), locality_slug: optStr(80),
  lon, lat,
  footprint_geojson: z.any().optional(),
  rera_number: optStr(80), rera_status: optStr(80), website: z.preprocess((v) => (v === '' || v == null ? null : v), z.string().url().max(500).nullable().optional()),
  launch_date: optDate, expected_completion: optDate, actual_completion: optDate, possession_date: optDate,
  land_area_sqm: optNum, towers_count: optInt, floors_max: optInt, total_units: optInt, residential_units: optInt, commercial_units: optInt,
  configurations: list.optional(), amenities: list.optional(), parking: optStr(200), architect: optStr(200), contractor: optStr(200),
  sales_office_address: optStr(500), phone: optStr(40), email: z.preprocess((v) => (v === '' || v == null ? null : v), z.string().email().nullable().optional()), whatsapp: optStr(40),
  description: optStr(4000), visibility: z.enum(['public', 'private', 'draft', 'archived']).default('draft'),
  is_demo: bool,
  ...Provenance,
});
export type ProjectInputT = z.infer<typeof ProjectInput>;

export const LandInput = z.object({
  locality_slug: optStr(80), village: optStr(120), survey_no: optStr(60), block_no: optStr(60), tp_scheme: optStr(60),
  original_plot_no: optStr(60), final_plot_no: optStr(60),
  lon: lon.optional(), lat: lat.optional(), geometry: z.any().optional(),
  boundary_kind: z.enum(['none', 'official', 'surveyed', 'user_uploaded', 'approximate']).default('none'),
  area_sqm: optNum,
  land_use: z.enum(['residential', 'commercial', 'industrial', 'agricultural', 'mixed', 'institutional', 'unknown']).default('unknown'),
  zoning: optStr(200), na_status: optStr(120), fsi: optNum, dev_regulations: optStr(2000), ownership_type: optStr(120),
  road_frontage_m: optNum, road_width_m: optNum, corner_plot: bool,
  listing_status: z.enum(['available', 'under_offer', 'sold', 'withdrawn']).optional(),
  asking_price: optNum, rate: optNum, rate_unit: z.enum(['per_sqft', 'per_sqyd', 'per_sqm', 'per_acre']).optional(),
  contact_business_name: optStr(200), contact_phone: optStr(40), contact_email: z.preprocess((v) => (v === '' || v == null ? null : v), z.string().email().nullable().optional()),
  visibility: z.enum(['public', 'private', 'draft', 'archived']).default('draft'),
  is_demo: bool,
  ...Provenance,
}).refine((v) => v.geometry || (v.lon != null && v.lat != null), { message: 'Provide lon/lat or a polygon geometry' });

export const DeveloperInput = z.object({
  name: z.string().trim().min(2).max(200), slug: optStr(120), website: z.preprocess((v) => (v === '' || v == null ? null : v), z.string().url().nullable().optional()),
  phone: optStr(40), email: z.preprocess((v) => (v === '' || v == null ? null : v), z.string().email().nullable().optional()), whatsapp: optStr(40),
  office_address: optStr(500), description: optStr(4000), logo_url: optStr(500),
  visibility: z.enum(['public', 'draft', 'archived']).default('public'), is_demo: bool,
  ...Provenance,
});

export const PriceObsInput = z.object({
  subject_type: z.enum(['project', 'land_listing', 'locality']).default('project'),
  project_rera_or_slug: optStr(120), subject_id: optStr(80),
  observed_on: optDate, price_kind: z.enum(['asking', 'transaction', 'launch', 'rental', 'maintenance', 'other_charge']),
  configuration: optStr(40), amount: optNum, amount_min: optNum, amount_max: optNum, rate: optNum,
  rate_unit: z.enum(['per_sqft', 'per_sqyd', 'per_sqm', 'per_acre', 'per_month', 'per_sqft_month']).nullable().optional(),
  area_basis: z.enum(['carpet', 'builtup', 'super_builtup', 'plot', 'unknown']).default('unknown'), sample_size: optInt,
  is_demo: bool,
  ...Provenance,
});

export const InventoryObsInput = z.object({
  project_rera_or_slug: optStr(120), project_id: optStr(80), observed_on: optDate,
  inventory_kind: z.enum(['advertised_availability', 'developer_reported_bookings', 'registered_sales']),
  configuration: optStr(40), total_units: optInt, booked_units: optInt, sold_units: optInt, available_units: optInt, reserved_units: optInt,
  is_demo: bool,
  ...Provenance,
});

export const slugify = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-').slice(0, 80);
export const VER_RANK: Record<string, number> = { officially_verified: 6, developer_reported: 5, market_reported: 4, user_submitted: 3, estimated: 2, unavailable: 1 };
