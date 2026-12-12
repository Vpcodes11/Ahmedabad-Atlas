-- Sources excluded by the source policy (terms of use / robots.txt) get their own status.
ALTER TABLE source_integrations DROP CONSTRAINT IF EXISTS source_integrations_status_check;
ALTER TABLE source_integrations ADD CONSTRAINT source_integrations_status_check CHECK (status IN ('working','partial','blocked','manual','not_found','excluded'));
