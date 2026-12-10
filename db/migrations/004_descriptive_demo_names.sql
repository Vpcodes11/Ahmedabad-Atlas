-- Give synthetic demo records self-explanatory names (they stay flagged is_demo and labelled DEMO in the UI).
UPDATE developers SET name = 'Sample developer ' || chr(64 + id) WHERE is_demo;

WITH named AS (
  SELECT p.id,
    'Sample ' || CASE p.category WHEN 'residential' THEN 'residential project' WHEN 'commercial' THEN 'office project'
      WHEN 'mixed_use' THEN 'mixed-use project' WHEN 'plotted' THEN 'plotted layout' ELSE 'project' END
    || ' · ' || coalesce(l.name, 'Ahmedabad') AS base,
    row_number() OVER (PARTITION BY p.category, p.locality_id ORDER BY p.slug) AS n,
    count(*) OVER (PARTITION BY p.category, p.locality_id) AS total
  FROM projects p LEFT JOIN localities l ON l.id = p.locality_id
  WHERE p.is_demo
)
UPDATE projects p SET name = named.base || CASE WHEN named.total > 1 THEN ' ' || named.n ELSE '' END
FROM named WHERE named.id = p.id;
