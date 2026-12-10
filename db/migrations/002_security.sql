-- Row-level security. The web app connects as the non-owner role `atlas_app`
-- and sets per-transaction GUCs:  app.role  (anon|registered|analyst|data_editor|admin|super_admin|auth)
--                                 app.user_id
-- Policies below are therefore enforced by PostgreSQL itself, not only by API code.

-- The runtime role is created without a password; scripts/bootstrap.mjs sets its password from
-- DATABASE_URL. On managed databases that forbid CREATE ROLE, the app falls back to the owner
-- connection (API-level role checks still apply; RLS is then bypassed by the table owner).
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'atlas_app') THEN
    CREATE ROLE atlas_app NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
  END IF;
EXCEPTION WHEN insufficient_privilege THEN
  RAISE NOTICE 'Cannot create role atlas_app on this server; runtime will use the owner connection';
END $$;

DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'atlas_app') THEN
    EXECUTE 'GRANT USAGE ON SCHEMA public TO atlas_app';
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO atlas_app';
    EXECUTE 'GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO atlas_app';
    EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON schema_migrations, data_sources, cities FROM atlas_app';
  END IF;
END $$;

CREATE OR REPLACE FUNCTION app_role() RETURNS text LANGUAGE sql STABLE AS $$
  SELECT coalesce(nullif(current_setting('app.role', true), ''), 'anon') $$;
CREATE OR REPLACE FUNCTION app_user_id() RETURNS int LANGUAGE sql STABLE AS $$
  SELECT nullif(current_setting('app.user_id', true), '')::int $$;
CREATE OR REPLACE FUNCTION app_is_staff() RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT app_role() IN ('super_admin','admin','data_editor','analyst') $$;
CREATE OR REPLACE FUNCTION app_can_edit() RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT app_role() IN ('super_admin','admin','data_editor') $$;
CREATE OR REPLACE FUNCTION app_is_admin() RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT app_role() IN ('super_admin','admin') $$;

-- Records with a visibility column: public sees only 'public'
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['projects','land_parcels','developers'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY %I ON %I FOR SELECT USING (visibility = ''public'' OR app_is_staff())', t||'_read', t);
    EXECUTE format('CREATE POLICY %I ON %I FOR INSERT WITH CHECK (app_can_edit())', t||'_ins', t);
    EXECUTE format('CREATE POLICY %I ON %I FOR UPDATE USING (app_can_edit()) WITH CHECK (app_can_edit())', t||'_upd', t);
    EXECUTE format('CREATE POLICY %I ON %I FOR DELETE USING (app_is_admin())', t||'_del', t);
  END LOOP;
END $$;

-- Reference / observation tables: readable by all, writable by editors
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['localities','admin_boundaries','infrastructure','pois','towers','floors','units',
    'project_status_history','inventory_observations','price_observations','transaction_observations',
    'land_listings','documents','verification_records'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY %I ON %I FOR SELECT USING (true)', t||'_read', t);
    EXECUTE format('CREATE POLICY %I ON %I FOR INSERT WITH CHECK (app_can_edit())', t||'_ins', t);
    EXECUTE format('CREATE POLICY %I ON %I FOR UPDATE USING (app_can_edit())', t||'_upd', t);
    EXECUTE format('CREATE POLICY %I ON %I FOR DELETE USING (app_can_edit())', t||'_del', t);
  END LOOP;
END $$;

-- Users: only admins, the user themself, or the login lookup
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
CREATE POLICY users_read ON users FOR SELECT USING (app_is_admin() OR id = app_user_id() OR app_role() = 'auth');
CREATE POLICY users_ins ON users FOR INSERT WITH CHECK (app_is_admin() OR (app_role() = 'auth' AND role = 'registered'));
CREATE POLICY users_upd ON users FOR UPDATE USING (app_is_admin());

-- Personal data
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['collections','saved_items','map_views'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY %I ON %I FOR ALL USING (user_id = app_user_id()) WITH CHECK (user_id = app_user_id())', t||'_own', t);
  END LOOP;
END $$;

-- Custom GIS layers: public ones readable; private ones only by owner/staff
ALTER TABLE geo_layers ENABLE ROW LEVEL SECURITY;
CREATE POLICY geo_layers_read ON geo_layers FOR SELECT USING (visibility = 'public' OR owner_id = app_user_id() OR app_is_staff());
CREATE POLICY geo_layers_write ON geo_layers FOR ALL USING (owner_id = app_user_id() OR app_can_edit()) WITH CHECK (owner_id = app_user_id() OR app_can_edit());

-- Submissions: any signed-in user may submit; staff review
ALTER TABLE submissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY submissions_read ON submissions FOR SELECT USING (app_is_staff() OR submitted_by = app_user_id());
CREATE POLICY submissions_ins ON submissions FOR INSERT WITH CHECK (app_user_id() IS NOT NULL OR app_can_edit());
CREATE POLICY submissions_upd ON submissions FOR UPDATE USING (app_can_edit());

-- Data management tables: staff only; audit log is append-only for the app
ALTER TABLE import_batches ENABLE ROW LEVEL SECURITY;
CREATE POLICY import_batches_all ON import_batches FOR ALL USING (app_can_edit()) WITH CHECK (app_can_edit());
ALTER TABLE record_versions ENABLE ROW LEVEL SECURITY;
CREATE POLICY record_versions_read ON record_versions FOR SELECT USING (app_is_staff());
CREATE POLICY record_versions_ins ON record_versions FOR INSERT WITH CHECK (app_can_edit());
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY audit_read ON audit_logs FOR SELECT USING (app_is_admin());
CREATE POLICY audit_ins ON audit_logs FOR INSERT WITH CHECK (true);
DO $$ BEGIN IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='atlas_app') THEN EXECUTE 'REVOKE UPDATE, DELETE ON audit_logs FROM atlas_app'; END IF; END $$;
