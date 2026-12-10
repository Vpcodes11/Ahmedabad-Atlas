-- Pre-aggregated analytics grids derived from source data (e.g. OSM building coverage).
CREATE TABLE analytics_cells (
  id          serial PRIMARY KEY,
  city_id     int NOT NULL REFERENCES cities(id),
  layer       text NOT NULL,
  cell        geometry(Polygon,4326) NOT NULL,
  value       numeric NOT NULL,
  props       jsonb NOT NULL DEFAULT '{}',
  source_id   int REFERENCES data_sources(id),
  retrieved_on date,
  verification text NOT NULL DEFAULT 'estimated'
);
CREATE INDEX analytics_cells_layer_idx ON analytics_cells(layer);
CREATE INDEX analytics_cells_geom_idx ON analytics_cells USING gist(cell);
ALTER TABLE analytics_cells ENABLE ROW LEVEL SECURITY;
CREATE POLICY analytics_cells_read ON analytics_cells FOR SELECT USING (true);
CREATE POLICY analytics_cells_write ON analytics_cells FOR ALL USING (app_can_edit()) WITH CHECK (app_can_edit());
DO $$ BEGIN IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='atlas_app') THEN
  EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON analytics_cells TO atlas_app';
  EXECUTE 'GRANT USAGE, SELECT ON SEQUENCE analytics_cells_id_seq TO atlas_app';
END IF; END $$;

-- Convenience view: public project summary with latest observations
CREATE OR REPLACE VIEW project_summary WITH (security_invoker = true) AS
SELECT p.*,
  d.name AS developer_name, d.slug AS developer_slug,
  l.name AS locality_name, l.slug AS locality_slug,
  (SELECT row_to_json(i) FROM inventory_observations i WHERE i.project_id = p.id ORDER BY observed_on DESC LIMIT 1) AS latest_inventory,
  (SELECT row_to_json(po) FROM price_observations po WHERE po.subject_type = 'project' AND po.subject_id = p.id::text AND po.price_kind = 'asking' ORDER BY observed_on DESC LIMIT 1) AS latest_asking
FROM projects p
LEFT JOIN developers d ON d.id = p.developer_id
LEFT JOIN localities l ON l.id = p.locality_id;
DO $$ BEGIN IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='atlas_app') THEN EXECUTE 'GRANT SELECT ON project_summary TO atlas_app'; END IF; END $$;
