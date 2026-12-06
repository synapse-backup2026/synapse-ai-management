CREATE TABLE petty_receipt_documents (
  file_id TEXT PRIMARY KEY REFERENCES petty_files(id),
  entry_id TEXT NOT NULL REFERENCES petty_entries(id),
  slot TEXT NOT NULL CHECK (slot IN ('invoice', 'receipt')),
  payload TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1))
);
CREATE UNIQUE INDEX petty_receipt_active_slot ON petty_receipt_documents(entry_id, slot) WHERE active = 1;
REVOKE ALL ON petty_receipt_documents FROM PUBLIC;
ALTER TABLE petty_receipt_documents ENABLE ROW LEVEL SECURITY;

ALTER TABLE petty_entries ADD CONSTRAINT petty_current_expense_management_approval CHECK (
  COALESCE(entry_meta::jsonb->>'current_expense', 'false') <> 'true'
  OR (status NOT IN ('authorized', 'paid', 'accounting', 'approved') AND entry_meta::jsonb->>'paid_at' IS NULL)
  OR (
    COALESCE(entry_meta::jsonb #>> '{management_approval,by}', '') = 'ekramiihamid@gmail.com'
    AND COALESCE(entry_meta::jsonb #>> '{management_approval,at}', '') <> ''
  )
) NOT VALID;
