-- Einmalig als Eigentümer in einer separaten Testdatenbank ausführen.
-- Der Webdienst selbst benötigt weder DDL- noch Löschrechte.
BEGIN;
CREATE SCHEMA IF NOT EXISTS sicherodernicht_test;
REVOKE ALL ON SCHEMA sicherodernicht_test FROM PUBLIC;
CREATE TABLE IF NOT EXISTS sicherodernicht_test.app_store (
  id integer PRIMARY KEY CHECK (id = 1),
  -- JSON bewahrt die Schlüsselreihenfolge für den Änderungsvergleich der App.
  payload json NOT NULL CHECK (json_typeof(payload) = 'object'),
  revision integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO sicherodernicht_test.app_store (id, payload)
VALUES (1, '{"ratings":[],"moderationReports":[],"incidentHistory":[]}')
ON CONFLICT (id) DO NOTHING;
COMMIT;
