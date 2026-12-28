-- Soft delete de l'historique IK. A executer dans Supabase SQL Editor.
-- La table deleted_records existe deja (gestion-manager, 019_soft_delete.sql).

ALTER TABLE ik_sheets ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS ik_sheets_active
  ON ik_sheets(user_email, created_at DESC) WHERE deleted_at IS NULL;
