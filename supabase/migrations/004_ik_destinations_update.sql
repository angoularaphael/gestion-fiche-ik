-- Trajets IK : retirer Boxing Center Balma, remplacer Break'in School
-- par Controle distribution boites aux lettres (km tires entre 80 et 200).
-- A executer dans Supabase SQL Editor apres 003_ik_soft_delete.sql.

CREATE TABLE IF NOT EXISTS deleted_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_table TEXT NOT NULL,
  source_id TEXT NOT NULL,
  payload JSONB NOT NULL,
  deleted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_by TEXT
);

ALTER TABLE ik_destinations ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;
ALTER TABLE ik_destinations ADD COLUMN IF NOT EXISTS kms_min INTEGER;
ALTER TABLE ik_destinations ADD COLUMN IF NOT EXISTS kms_max INTEGER;
ALTER TABLE ik_sheet_lines ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS ik_destinations_active
  ON ik_destinations (label) WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS ik_sheet_lines_active
  ON ik_sheet_lines (sheet_id, sort_order) WHERE deleted_at IS NULL;

-- Catalogue : Boxing Center Balma
INSERT INTO deleted_records (source_table, source_id, payload, deleted_by)
SELECT 'ik_destinations', id::text, to_jsonb(d), 'migration-004'
FROM ik_destinations d
WHERE d.label = 'Boxing Center Balma'
  AND d.deleted_at IS NULL;

UPDATE ik_destinations
SET deleted_at = now()
WHERE label = 'Boxing Center Balma'
  AND deleted_at IS NULL;

-- Fiches deja generees : retirer les lignes Boxing Center Balma
INSERT INTO deleted_records (source_table, source_id, payload, deleted_by)
SELECT 'ik_sheet_lines', id::text, to_jsonb(l), 'migration-004'
FROM ik_sheet_lines l
WHERE l.label = 'Boxing Center Balma'
  AND l.deleted_at IS NULL;

UPDATE ik_sheet_lines
SET deleted_at = now()
WHERE label = 'Boxing Center Balma'
  AND deleted_at IS NULL;

UPDATE ik_sheets s
SET
  total_km = COALESCE(agg.km, 0),
  total_eur = COALESCE(agg.eur, 0)
FROM ik_sheets s2
LEFT JOIN (
  SELECT
    sheet_id,
    SUM(kms)::INTEGER AS km,
    ROUND(SUM(amount), 2) AS eur
  FROM ik_sheet_lines
  WHERE deleted_at IS NULL
  GROUP BY sheet_id
) agg ON agg.sheet_id = s2.id
WHERE s.id = s2.id
  AND s.deleted_at IS NULL
  AND EXISTS (
    SELECT 1
    FROM ik_sheet_lines l
    WHERE l.sheet_id = s.id
      AND l.label = 'Boxing Center Balma'
  );

-- Break'in School vers boites aux lettres
UPDATE ik_destinations
SET
  label = 'Contrôle distribution boîtes aux lettres',
  kms = 140,
  kms_min = 80,
  kms_max = 200,
  category = 'moyen',
  weight = 15
WHERE deleted_at IS NULL
  AND label ~* 'break.?in.?school'
  AND NOT EXISTS (
    SELECT 1
    FROM ik_destinations other
    WHERE other.label = 'Contrôle distribution boîtes aux lettres'
      AND other.kms = 140
      AND other.id <> ik_destinations.id
  );

INSERT INTO deleted_records (source_table, source_id, payload, deleted_by)
SELECT 'ik_destinations', id::text, to_jsonb(d), 'migration-004'
FROM ik_destinations d
WHERE d.deleted_at IS NULL
  AND d.label ~* 'break.?in.?school';

UPDATE ik_destinations
SET deleted_at = now()
WHERE deleted_at IS NULL
  AND label ~* 'break.?in.?school';

INSERT INTO ik_destinations (label, kms, category, weight, kms_min, kms_max)
VALUES ('Contrôle distribution boîtes aux lettres', 140, 'moyen', 15, 80, 200)
ON CONFLICT (label, kms) DO UPDATE
SET
  kms_min = 80,
  kms_max = 200,
  category = 'moyen',
  weight = 15,
  deleted_at = NULL;

UPDATE ik_sheet_lines
SET label = 'Contrôle distribution boîtes aux lettres'
WHERE deleted_at IS NULL
  AND label ~* 'break.?in.?school';
