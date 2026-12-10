-- Published statistics may be ranges; store min/max rather than inventing a midpoint.
ALTER TABLE market_observations ALTER COLUMN value DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS value_min numeric, ADD COLUMN IF NOT EXISTS value_max numeric, ADD COLUMN IF NOT EXISTS extra jsonb NOT NULL DEFAULT '{}';
ALTER TABLE market_observations ADD CONSTRAINT market_obs_has_value CHECK (value IS NOT NULL OR value_min IS NOT NULL OR value_max IS NOT NULL);

-- Town planning schemes (AUDA list). Geometry is not published as GIS; the F-form PDF is linked.
CREATE TABLE IF NOT EXISTS tp_schemes (
  id            serial PRIMARY KEY,
  authority     text NOT NULL,
  tps_no        text NOT NULL,
  area_village  text,
  draft_sanctioned_on date,
  preliminary_sanctioned_on date,
  final_sanctioned_on date,
  stage         text,
  document_url  text,
  locality_id   int REFERENCES localities(id),
  source_url    text,
  retrieved_on  date,
  verification  text NOT NULL DEFAULT 'officially_verified',
  UNIQUE (authority, tps_no, area_village)
);
ALTER TABLE tp_schemes ENABLE ROW LEVEL SECURITY;
CREATE POLICY tp_schemes_read ON tp_schemes FOR SELECT USING (true);
CREATE POLICY tp_schemes_write ON tp_schemes FOR ALL USING (app_can_edit()) WITH CHECK (app_can_edit());
DO $$ BEGIN IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='atlas_app') THEN
  EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON tp_schemes TO atlas_app'; EXECUTE 'GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO atlas_app';
END IF; END $$;
