ALTER TABLE researcher_accounts ADD COLUMN phone_verified INTEGER NOT NULL DEFAULT 1;
ALTER TABLE researcher_accounts DROP CONSTRAINT researcher_accounts_phone_key;
CREATE UNIQUE INDEX researcher_verified_phone ON researcher_accounts(phone) WHERE phone_verified=1;
