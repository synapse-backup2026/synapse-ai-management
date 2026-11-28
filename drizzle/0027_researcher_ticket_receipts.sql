CREATE TABLE IF NOT EXISTS researcher_ticket_counter (
 singleton INTEGER PRIMARY KEY CHECK (singleton=1),
 number INTEGER NOT NULL CHECK (number BETWEEN 0 AND 899999)
);
--> statement-breakpoint
INSERT INTO researcher_ticket_counter(singleton,number) VALUES(1,0) ON CONFLICT(singleton) DO NOTHING;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS researcher_ticket_receipts (
 ticket_id TEXT PRIMARY KEY REFERENCES ops_items(id) ON DELETE CASCADE,
 number INTEGER NOT NULL UNIQUE CHECK (number BETWEEN 1 AND 899999)
);
