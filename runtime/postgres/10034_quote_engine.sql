CREATE TABLE quote_engine_versions (
  kind TEXT NOT NULL,
  record_id TEXT NOT NULL,
  version INTEGER NOT NULL,
  status TEXT NOT NULL,
  actor TEXT NOT NULL,
  payload TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (kind, record_id, version)
);

REVOKE ALL ON quote_engine_versions FROM PUBLIC;
ALTER TABLE quote_engine_versions ENABLE ROW LEVEL SECURITY;
