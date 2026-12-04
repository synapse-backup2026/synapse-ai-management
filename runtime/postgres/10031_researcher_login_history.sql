CREATE TABLE researcher_login_history (
 id TEXT PRIMARY KEY,
 account_id TEXT NOT NULL REFERENCES researcher_accounts(id) ON DELETE CASCADE,
 logged_in_at BIGINT NOT NULL,
 method TEXT NOT NULL CHECK (method IN ('password','email_code','sms_code','activation'))
);

CREATE INDEX researcher_login_history_account_time
 ON researcher_login_history(account_id, logged_in_at DESC, id DESC);

REVOKE ALL ON researcher_login_history FROM PUBLIC;
ALTER TABLE researcher_login_history ENABLE ROW LEVEL SECURITY;
