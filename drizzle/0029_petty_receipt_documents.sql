CREATE TABLE petty_receipt_documents (
  file_id TEXT PRIMARY KEY REFERENCES petty_files(id),
  entry_id TEXT NOT NULL REFERENCES petty_entries(id),
  slot TEXT NOT NULL CHECK (slot IN ('invoice', 'receipt')),
  payload TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1))
);
--> statement-breakpoint
CREATE UNIQUE INDEX petty_receipt_active_slot ON petty_receipt_documents(entry_id, slot) WHERE active = 1;
--> statement-breakpoint
CREATE TRIGGER petty_current_expense_approval_insert
BEFORE INSERT ON petty_entries
WHEN json_extract(NEW.entry_meta,'$.current_expense') = 1
 AND (NEW.status IN ('authorized','paid','accounting','approved') OR json_extract(NEW.entry_meta,'$.paid_at') IS NOT NULL)
 AND (COALESCE(json_extract(NEW.entry_meta,'$.management_approval.by'),'') <> 'ekramiihamid@gmail.com'
      OR COALESCE(json_extract(NEW.entry_meta,'$.management_approval.at'),'') = '')
BEGIN SELECT RAISE(ABORT,'Management approval required'); END;
--> statement-breakpoint
CREATE TRIGGER petty_current_expense_approval_update
BEFORE UPDATE ON petty_entries
WHEN json_extract(NEW.entry_meta,'$.current_expense') = 1
 AND (NEW.status IN ('authorized','paid','accounting','approved') OR json_extract(NEW.entry_meta,'$.paid_at') IS NOT NULL)
 AND (COALESCE(json_extract(NEW.entry_meta,'$.management_approval.by'),'') <> 'ekramiihamid@gmail.com'
      OR COALESCE(json_extract(NEW.entry_meta,'$.management_approval.at'),'') = '')
BEGIN SELECT RAISE(ABORT,'Management approval required'); END;
