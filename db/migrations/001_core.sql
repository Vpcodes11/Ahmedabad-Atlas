-- Ahmedabad Atlas — core schema (PostgreSQL 16 + PostGIS 3)
-- All geometries are EPSG:4326 (WGS84). Areas/lengths computed via ::geography.
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- ---------------------------------------------------------------------------
-- Provenance vocabulary (used by every fact table)
--   verification: officially_verified | developer_reported | market_reported |
--                 user_submitted | estimated | unavailable
--   confidence:   high | medium | low
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION verification_rank(v text) RETURNS int LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE v WHEN 'officially_verified' THEN 6 WHEN 'developer_reported' THEN 5
    WHEN 'market_reported' THEN 4 WHEN 'user_submitted' THEN 3 WHEN 'estimated' THEN 2 ELSE 1 END
$$;

CREATE TABLE data_sources (
  id            serial PRIMARY KEY,
  code          text UNIQUE NOT NULL,
  organization  text NOT NULL,
  name          text NOT NULL,
  url           text,
  license       text,
  attribution   text,
  access_method text NOT NULL CHECK (access_method IN ('open_download','api','vector_tiles','manual_import','licensed','unavailable','editorial')),
  status        text NOT NULL DEFAULT 'active' CHECK (status IN ('active','unavailable','manual','planned')),
  terms_notes   text,
  last_checked  date,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE cities (
  id           serial PRIMARY KEY,
  slug         text UNIQUE NOT NULL,
  name         text NOT NULL,
  state        text NOT NULL,
  country      text NOT NULL DEFAULT 'India',
  center       geometry(Point,4326) NOT NULL,
  default_zoom real NOT NULL DEFAULT 11,
  bbox         geometry(Polygon,4326),
  active       boolean NOT NULL DEFAULT true
);

-- Reusable provenance column set (copied into each table for query simplicity)
-- source_id, source_url, source_published_on, retrieved_on, verification, confidence

CREATE TABLE admin_boundaries (
  id            serial PRIMARY KEY,
  city_id       int NOT NULL REFERENCES cities(id),
  kind          text NOT NULL CHECK (kind IN ('ward','zone','municipal_limit','planning_authority','tp_scheme','dp_zone','village','other')),
  code          text,
  name          text NOT NULL,
  jurisdiction  text,
  geom          geometry(MultiPolygon,4326) NOT NULL,
  properties    jsonb NOT NULL DEFAULT '{}',
  source_id     int REFERENCES data_sources(id),
  source_url    text,
  source_published_on date,
  retrieved_on  date,
  verification  text NOT NULL DEFAULT 'unavailable',
  confidence    text NOT NULL DEFAULT 'low',
  notes         text
);
CREATE INDEX admin_boundaries_geom_idx ON admin_boundaries USING gist(geom);
CREATE INDEX admin_boundaries_kind_idx ON admin_boundaries(city_id, kind);

CREATE TABLE localities (
  id            serial PRIMARY KEY,
  city_id       int NOT NULL REFERENCES cities(id),
  slug          text UNIQUE NOT NULL,
  name          text NOT NULL,
  kind          text NOT NULL DEFAULT 'suburb',
  jurisdiction  text NOT NULL DEFAULT 'unknown',
  jurisdiction_note text,
  description   text,
  centroid      geometry(Point,4326) NOT NULL,
  boundary      geometry(MultiPolygon,4326),
  boundary_kind text NOT NULL DEFAULT 'none' CHECK (boundary_kind IN ('none','osm','official','user_drawn')),
  osm_ref       text,
  source_id     int REFERENCES data_sources(id),
  source_url    text,
  retrieved_on  date,
  verification  text NOT NULL DEFAULT 'unavailable',
  confidence    text NOT NULL DEFAULT 'low'
);
CREATE INDEX localities_centroid_idx ON localities USING gist(centroid);
CREATE INDEX localities_boundary_idx ON localities USING gist(boundary);
CREATE INDEX localities_name_trgm ON localities USING gin(name gin_trgm_ops);

CREATE TABLE developers (
  id            serial PRIMARY KEY,
  slug          text UNIQUE NOT NULL,
  name          text NOT NULL,
  website       text,
  phone         text,
  email         text,
  whatsapp      text,
  office_address text,
  description   text,
  logo_url      text,
  is_demo       boolean NOT NULL DEFAULT false,
  visibility    text NOT NULL DEFAULT 'public' CHECK (visibility IN ('public','draft','archived')),
  source_id     int REFERENCES data_sources(id),
  source_url    text,
  retrieved_on  date,
  verification  text NOT NULL DEFAULT 'unavailable',
  confidence    text NOT NULL DEFAULT 'low',
  version       int NOT NULL DEFAULT 1,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX developers_name_trgm ON developers USING gin(name gin_trgm_ops);

CREATE TABLE projects (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  city_id       int NOT NULL REFERENCES cities(id),
  slug          text UNIQUE NOT NULL,
  name          text NOT NULL,
  developer_id  int REFERENCES developers(id),
  category      text NOT NULL CHECK (category IN ('residential','commercial','mixed_use','industrial','plotted','other')),
  status        text NOT NULL DEFAULT 'unknown' CHECK (status IN ('completed','under_construction','upcoming','delayed','stalled','inactive','unknown')),
  status_verified boolean NOT NULL DEFAULT false,
  address       text,
  locality_id   int REFERENCES localities(id),
  geom          geometry(Point,4326) NOT NULL,
  footprint     geometry(MultiPolygon,4326),
  rera_number   text,
  rera_status   text,
  website       text,
  launch_date   date,
  expected_completion date,
  actual_completion   date,
  possession_date     date,
  land_area_sqm numeric,
  towers_count  int,
  floors_max    int,
  total_units   int,
  residential_units int,
  commercial_units  int,
  configurations text[] NOT NULL DEFAULT '{}',
  amenities     text[] NOT NULL DEFAULT '{}',
  parking       text,
  architect     text,
  contractor    text,
  sales_office_address text,
  phone         text,
  email         text,
  whatsapp      text,
  description   text,
  is_demo       boolean NOT NULL DEFAULT false,
  visibility    text NOT NULL DEFAULT 'public' CHECK (visibility IN ('public','private','draft','archived')),
  source_id     int REFERENCES data_sources(id),
  source_url    text,
  source_published_on date,
  retrieved_on  date,
  verification  text NOT NULL DEFAULT 'unavailable',
  confidence    text NOT NULL DEFAULT 'low',
  last_verified_at timestamptz,
  version       int NOT NULL DEFAULT 1,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX projects_geom_idx ON projects USING gist(geom);
CREATE INDEX projects_footprint_idx ON projects USING gist(footprint);
CREATE INDEX projects_name_trgm ON projects USING gin(name gin_trgm_ops);
CREATE INDEX projects_rera_idx ON projects(rera_number);
CREATE INDEX projects_filter_idx ON projects(status, category, visibility);

CREATE TABLE towers (
  id          serial PRIMARY KEY,
  project_id  uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  name        text NOT NULL,
  floors      int,
  height_m    numeric,
  height_kind text NOT NULL DEFAULT 'estimated' CHECK (height_kind IN ('surveyed','developer_reported','estimated')),
  footprint   geometry(Polygon,4326),
  status      text,
  verification text NOT NULL DEFAULT 'estimated'
);
CREATE TABLE floors (
  id        serial PRIMARY KEY,
  tower_id  int NOT NULL REFERENCES towers(id) ON DELETE CASCADE,
  level     int NOT NULL,
  units_count int,
  UNIQUE (tower_id, level)
);
CREATE TABLE units (
  id          serial PRIMARY KEY,
  project_id  uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  tower_id    int REFERENCES towers(id) ON DELETE CASCADE,
  floor_id    int REFERENCES floors(id) ON DELETE CASCADE,
  unit_no     text,
  configuration text,
  carpet_area_sqm numeric,
  builtup_area_sqm numeric,
  super_builtup_area_sqm numeric,
  status      text CHECK (status IN ('available','booked','sold','reserved','unknown')),
  source_id   int REFERENCES data_sources(id),
  verification text NOT NULL DEFAULT 'unavailable'
);

CREATE TABLE project_status_history (
  id          serial PRIMARY KEY,
  project_id  uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  status      text NOT NULL,
  observed_on date NOT NULL,
  note        text,
  source_id   int REFERENCES data_sources(id),
  source_url  text,
  verification text NOT NULL DEFAULT 'unavailable',
  confidence  text NOT NULL DEFAULT 'low'
);

-- Inventory: the three kinds are NEVER merged.
CREATE TABLE inventory_observations (
  id          serial PRIMARY KEY,
  project_id  uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  tower_id    int REFERENCES towers(id) ON DELETE CASCADE,
  observed_on date NOT NULL,
  inventory_kind text NOT NULL CHECK (inventory_kind IN ('advertised_availability','developer_reported_bookings','registered_sales')),
  configuration text,
  total_units int,
  booked_units int,
  sold_units int,
  available_units int,
  reserved_units int,
  source_id   int REFERENCES data_sources(id),
  source_url  text,
  retrieved_on date,
  verification text NOT NULL DEFAULT 'unavailable',
  confidence  text NOT NULL DEFAULT 'low',
  is_demo     boolean NOT NULL DEFAULT false
);
CREATE INDEX inventory_obs_project_idx ON inventory_observations(project_id, observed_on);

-- Prices always carry their area basis; comparisons across bases are flagged.
CREATE TABLE price_observations (
  id          serial PRIMARY KEY,
  subject_type text NOT NULL CHECK (subject_type IN ('project','land_listing','locality')),
  subject_id  text NOT NULL,
  geom        geometry(Point,4326),
  observed_on date NOT NULL,
  price_kind  text NOT NULL CHECK (price_kind IN ('asking','transaction','launch','rental','maintenance','other_charge')),
  configuration text,
  amount      numeric,
  amount_min  numeric,
  amount_max  numeric,
  currency    text NOT NULL DEFAULT 'INR',
  rate        numeric,
  rate_unit   text CHECK (rate_unit IN ('per_sqft','per_sqyd','per_sqm','per_acre','per_month','per_sqft_month')),
  area_basis  text NOT NULL DEFAULT 'unknown' CHECK (area_basis IN ('carpet','builtup','super_builtup','plot','unknown')),
  sample_size int,
  source_id   int REFERENCES data_sources(id),
  source_url  text,
  retrieved_on date,
  verification text NOT NULL DEFAULT 'unavailable',
  confidence  text NOT NULL DEFAULT 'low',
  is_demo     boolean NOT NULL DEFAULT false
);
CREATE INDEX price_obs_subject_idx ON price_observations(subject_type, subject_id);
CREATE INDEX price_obs_geom_idx ON price_observations USING gist(geom);

CREATE TABLE transaction_observations (
  id          serial PRIMARY KEY,
  project_id  uuid REFERENCES projects(id) ON DELETE SET NULL,
  locality_id int REFERENCES localities(id),
  geom        geometry(Point,4326),
  registered_on date NOT NULL,
  consideration numeric,
  area_sqm    numeric,
  area_basis  text NOT NULL DEFAULT 'unknown',
  document_ref text,
  source_id   int REFERENCES data_sources(id),
  source_url  text,
  verification text NOT NULL DEFAULT 'unavailable',
  confidence  text NOT NULL DEFAULT 'low',
  is_demo     boolean NOT NULL DEFAULT false
);

CREATE TABLE land_parcels (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  city_id     int NOT NULL REFERENCES cities(id),
  locality_id int REFERENCES localities(id),
  village     text,
  survey_no   text,
  block_no    text,
  tp_scheme   text,
  original_plot_no text,
  final_plot_no text,
  geom        geometry(MultiPolygon,4326),
  centroid    geometry(Point,4326) NOT NULL,
  boundary_kind text NOT NULL DEFAULT 'none' CHECK (boundary_kind IN ('none','official','surveyed','user_uploaded','approximate')),
  area_sqm    numeric,
  land_use    text CHECK (land_use IN ('residential','commercial','industrial','agricultural','mixed','institutional','unknown')),
  zoning      text,
  na_status   text,
  fsi         numeric,
  dev_regulations text,
  ownership_type text,
  road_frontage_m numeric,
  road_width_m numeric,
  corner_plot boolean,
  is_demo     boolean NOT NULL DEFAULT false,
  visibility  text NOT NULL DEFAULT 'public' CHECK (visibility IN ('public','private','draft','archived')),
  source_id   int REFERENCES data_sources(id),
  source_url  text,
  retrieved_on date,
  verification text NOT NULL DEFAULT 'unavailable',
  confidence  text NOT NULL DEFAULT 'low',
  version     int NOT NULL DEFAULT 1,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX land_parcels_geom_idx ON land_parcels USING gist(geom);
CREATE INDEX land_parcels_centroid_idx ON land_parcels USING gist(centroid);
CREATE INDEX land_parcels_ids_idx ON land_parcels(survey_no, final_plot_no, tp_scheme);

CREATE TABLE land_listings (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parcel_id   uuid NOT NULL REFERENCES land_parcels(id) ON DELETE CASCADE,
  status      text NOT NULL DEFAULT 'available' CHECK (status IN ('available','under_offer','sold','withdrawn')),
  asking_price numeric,
  rate        numeric,
  rate_unit   text CHECK (rate_unit IN ('per_sqft','per_sqyd','per_sqm','per_acre')),
  contact_business_name text,
  contact_phone text,
  contact_email text,
  listed_on   date,
  is_demo     boolean NOT NULL DEFAULT false,
  source_id   int REFERENCES data_sources(id),
  source_url  text,
  verification text NOT NULL DEFAULT 'unavailable',
  confidence  text NOT NULL DEFAULT 'low',
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE infrastructure (
  id          serial PRIMARY KEY,
  city_id     int NOT NULL REFERENCES cities(id),
  kind        text NOT NULL,
  name        text,
  status      text NOT NULL DEFAULT 'unknown' CHECK (status IN ('proposed','approved','under_construction','operational','cancelled','unknown')),
  geom        geometry(Geometry,4326) NOT NULL,
  properties  jsonb NOT NULL DEFAULT '{}',
  jurisdiction text,
  source_id   int REFERENCES data_sources(id),
  source_url  text,
  source_published_on date,
  retrieved_on date,
  verification text NOT NULL DEFAULT 'unavailable',
  confidence  text NOT NULL DEFAULT 'low'
);
CREATE INDEX infrastructure_geom_idx ON infrastructure USING gist(geom);
CREATE INDEX infrastructure_kind_idx ON infrastructure(kind);

CREATE TABLE pois (
  id          serial PRIMARY KEY,
  city_id     int NOT NULL REFERENCES cities(id),
  category    text NOT NULL,
  subcategory text,
  name        text,
  geom        geometry(Point,4326) NOT NULL,
  osm_ref     text,
  source_id   int REFERENCES data_sources(id),
  retrieved_on date,
  verification text NOT NULL DEFAULT 'market_reported',
  confidence  text NOT NULL DEFAULT 'medium'
);
CREATE INDEX pois_geom_idx ON pois USING gist(geom);
CREATE INDEX pois_cat_idx ON pois(category);
CREATE INDEX pois_name_trgm ON pois USING gin(name gin_trgm_ops);

CREATE TABLE geo_layers (
  id          serial PRIMARY KEY,
  city_id     int REFERENCES cities(id),
  slug        text UNIQUE NOT NULL,
  name        text NOT NULL,
  description text,
  owner_id    int,
  visibility  text NOT NULL DEFAULT 'private' CHECK (visibility IN ('public','private')),
  data        jsonb NOT NULL,
  source_id   int REFERENCES data_sources(id),
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE documents (
  id          serial PRIMARY KEY,
  subject_type text NOT NULL,
  subject_id  text NOT NULL,
  kind        text NOT NULL CHECK (kind IN ('image','rendering','construction_photo','brochure','floorplan','masterplan','approved_plan','registration','other')),
  title       text,
  url         text,
  storage_path text,
  mime        text,
  size_bytes  int,
  uploaded_by int,
  source_id   int REFERENCES data_sources(id),
  verification text NOT NULL DEFAULT 'unavailable',
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX documents_subject_idx ON documents(subject_type, subject_id);

CREATE TABLE verification_records (
  id          serial PRIMARY KEY,
  subject_type text NOT NULL,
  subject_id  text NOT NULL,
  field       text,
  verification text NOT NULL,
  evidence_url text,
  note        text,
  verified_by int,
  verified_at timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- Users, roles, personal data
-- ---------------------------------------------------------------------------
CREATE TABLE users (
  id          serial PRIMARY KEY,
  email       text UNIQUE NOT NULL,
  name        text,
  password_hash text NOT NULL,
  role        text NOT NULL DEFAULT 'registered' CHECK (role IN ('super_admin','admin','data_editor','analyst','registered')),
  disabled    boolean NOT NULL DEFAULT false,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE collections (
  id        serial PRIMARY KEY,
  user_id   int NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name      text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE saved_items (
  id          serial PRIMARY KEY,
  user_id     int NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  collection_id int REFERENCES collections(id) ON DELETE CASCADE,
  subject_type text NOT NULL CHECK (subject_type IN ('project','land_parcel','locality')),
  subject_id  text NOT NULL,
  note        text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, subject_type, subject_id)
);
CREATE TABLE map_views (
  id        serial PRIMARY KEY,
  user_id   int NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name      text NOT NULL,
  state     jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- Data management: submissions, imports, versions, audit
-- ---------------------------------------------------------------------------
CREATE TABLE submissions (
  id          serial PRIMARY KEY,
  submitted_by int REFERENCES users(id),
  subject_type text NOT NULL,
  subject_id  text,
  kind        text NOT NULL DEFAULT 'correction' CHECK (kind IN ('new_record','correction','conflict')),
  payload     jsonb NOT NULL,
  note        text,
  status      text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  reviewer_id int REFERENCES users(id),
  reviewed_at timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE import_batches (
  id          serial PRIMARY KEY,
  user_id     int REFERENCES users(id),
  target      text NOT NULL,
  filename    text,
  status      text NOT NULL DEFAULT 'preview' CHECK (status IN ('preview','committed','discarded')),
  rows        jsonb NOT NULL,
  report      jsonb NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  committed_at timestamptz
);
CREATE TABLE record_versions (
  id          serial PRIMARY KEY,
  subject_type text NOT NULL,
  subject_id  text NOT NULL,
  version     int NOT NULL,
  data        jsonb NOT NULL,
  changed_by  int REFERENCES users(id),
  change_note text,
  changed_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX record_versions_subject_idx ON record_versions(subject_type, subject_id, version);
CREATE TABLE audit_logs (
  id          bigserial PRIMARY KEY,
  user_id     int REFERENCES users(id),
  action      text NOT NULL,
  subject_type text,
  subject_id  text,
  detail      jsonb,
  ip          text,
  at          timestamptz NOT NULL DEFAULT now()
);


