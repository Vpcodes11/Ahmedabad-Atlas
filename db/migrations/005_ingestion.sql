-- Real-data ingestion: stable keys, geocoding confidence, field-level provenance, market statistics,
-- run tracking and source freshness checks.

ALTER TABLE projects
  ADD COLUMN IF NOT EXISTS ingest_key text UNIQUE,
  ADD COLUMN IF NOT EXISTS alt_names text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS pin_code text,
  ADD COLUMN IF NOT EXISTS registration_date date,
  ADD COLUMN IF NOT EXISTS revised_completion date,
  ADD COLUMN IF NOT EXISTS progress_pct numeric,
  ADD COLUMN IF NOT EXISTS date_precision jsonb NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS geocode_accuracy text NOT NULL DEFAULT 'unverified'
    CHECK (geocode_accuracy IN ('exact_building','project_site','approximate_address','locality','unverified')),
  ADD COLUMN IF NOT EXISTS geocode_source text,
  ADD COLUMN IF NOT EXISTS geocode_note text,
  ADD COLUMN IF NOT EXISTS field_sources jsonb NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS conflicts jsonb NOT NULL DEFAULT '[]',
  ADD COLUMN IF NOT EXISTS original_values jsonb NOT NULL DEFAULT '{}';
UPDATE projects SET geocode_accuracy = 'unverified', geocode_note = 'Synthetic demo position' WHERE is_demo;

ALTER TABLE developers ADD COLUMN IF NOT EXISTS ingest_key text UNIQUE, ADD COLUMN IF NOT EXISTS alt_names text[] NOT NULL DEFAULT '{}', ADD COLUMN IF NOT EXISTS field_sources jsonb NOT NULL DEFAULT '{}';
ALTER TABLE land_parcels ADD COLUMN IF NOT EXISTS ingest_key text UNIQUE, ADD COLUMN IF NOT EXISTS title text, ADD COLUMN IF NOT EXISTS issuer text,
  ADD COLUMN IF NOT EXISTS geocode_accuracy text NOT NULL DEFAULT 'unverified', ADD COLUMN IF NOT EXISTS field_sources jsonb NOT NULL DEFAULT '{}';
ALTER TABLE land_listings ADD COLUMN IF NOT EXISTS price_kind text, ADD COLUMN IF NOT EXISTS event_date date, ADD COLUMN IF NOT EXISTS notes text;
ALTER TABLE infrastructure ADD COLUMN IF NOT EXISTS ingest_key text UNIQUE, ADD COLUMN IF NOT EXISTS status_as_of date;
ALTER TABLE price_observations ADD COLUMN IF NOT EXISTS ingest_key text UNIQUE, ADD COLUMN IF NOT EXISTS source_name text, ADD COLUMN IF NOT EXISTS original_text text;

-- Published market statistics, kept at the geography the publisher used (never down-scaled).
CREATE TABLE IF NOT EXISTS market_observations (
  id          serial PRIMARY KEY,
  ingest_key  text UNIQUE,
  geography   text NOT NULL,
  locality_id int REFERENCES localities(id),
  metric      text NOT NULL,
  definition  text,
  value       numeric NOT NULL,
  unit        text NOT NULL,
  period      text NOT NULL,
  period_start date,
  publisher   text,
  published_on date,
  source_url  text,
  source_name text,
  retrieved_on date,
  verification text NOT NULL DEFAULT 'market_reported',
  confidence  text NOT NULL DEFAULT 'medium',
  notes       text
);
CREATE INDEX IF NOT EXISTS market_obs_metric_idx ON market_observations(metric, period_start);

CREATE TABLE IF NOT EXISTS ingest_runs (
  id          serial PRIMARY KEY,
  job         text NOT NULL,
  started_at  timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  status      text NOT NULL DEFAULT 'running' CHECK (status IN ('running','succeeded','failed','partial')),
  stats       jsonb NOT NULL DEFAULT '{}',
  error       text,
  dataset_hash text
);

CREATE TABLE IF NOT EXISTS source_checks (
  url          text PRIMARY KEY,
  last_checked timestamptz,
  http_status  int,
  content_hash text,
  changed_at   timestamptz,
  error        text,
  records      int NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS source_integrations (
  code        text PRIMARY KEY,
  name        text NOT NULL,
  url         text,
  status      text NOT NULL CHECK (status IN ('working','partial','blocked','manual','not_found')),
  method      text,
  last_attempt date,
  detail      text
);

DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['market_observations','ingest_runs','source_checks','source_integrations'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY %I ON %I FOR SELECT USING (true)', t||'_read', t);
    EXECUTE format('CREATE POLICY %I ON %I FOR ALL USING (app_can_edit()) WITH CHECK (app_can_edit())', t||'_write', t);
  END LOOP;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='atlas_app') THEN
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON market_observations, ingest_runs, source_checks, source_integrations TO atlas_app';
    EXECUTE 'GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO atlas_app';
  END IF;
END $$;
