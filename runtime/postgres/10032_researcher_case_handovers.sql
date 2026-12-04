CREATE TABLE IF NOT EXISTS researcher_case_handovers (
  account_id TEXT NOT NULL,
  case_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  id TEXT NOT NULL,
  payload TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (account_id, case_id, project_id, id)
);
REVOKE ALL ON researcher_case_handovers FROM PUBLIC;
ALTER TABLE researcher_case_handovers ENABLE ROW LEVEL SECURITY;
