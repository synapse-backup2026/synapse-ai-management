CREATE TABLE researcher_accounts (
 id TEXT PRIMARY KEY,
 phone TEXT NOT NULL UNIQUE,
 email TEXT NOT NULL UNIQUE,
 first_name TEXT NOT NULL,
 last_name TEXT NOT NULL,
 profile TEXT NOT NULL,
 accepted_at BIGINT NOT NULL,
 password_hash TEXT,
 activation_hash TEXT,
 activation_expires BIGINT,
 session_version INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE researcher_phone_challenges (
 id TEXT PRIMARY KEY,
 phone TEXT NOT NULL,
 purpose TEXT NOT NULL,
 code_hash TEXT NOT NULL,
 expires_at BIGINT NOT NULL
);
CREATE INDEX researcher_phone_challenge_expiry ON researcher_phone_challenges(expires_at);
CREATE TABLE researcher_sessions (
 token_hash TEXT PRIMARY KEY,
 account_id TEXT NOT NULL REFERENCES researcher_accounts(id) ON DELETE CASCADE,
 session_version INTEGER NOT NULL,
 expires_at BIGINT NOT NULL
);
CREATE INDEX researcher_session_expiry ON researcher_sessions(expires_at);
REVOKE ALL ON researcher_accounts, researcher_phone_challenges, researcher_sessions FROM PUBLIC;
ALTER TABLE researcher_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE researcher_phone_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE researcher_sessions ENABLE ROW LEVEL SECURITY;
