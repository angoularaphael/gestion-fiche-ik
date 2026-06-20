-- Fiches IK — Guillaume CESSAC
-- Exécuter dans Supabase SQL Editor

CREATE TABLE IF NOT EXISTS ik_destinations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  label TEXT NOT NULL,
  kms INTEGER NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('court', 'moyen', 'long')),
  weight INTEGER NOT NULL DEFAULT 10,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (label, kms)
);

CREATE TABLE IF NOT EXISTS ik_sheets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_email TEXT NOT NULL,
  year INTEGER NOT NULL,
  month INTEGER NOT NULL CHECK (month BETWEEN 1 AND 12),
  target_amount NUMERIC(10, 2),
  total_km INTEGER NOT NULL,
  total_eur NUMERIC(10, 2) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ik_sheet_lines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sheet_id UUID NOT NULL REFERENCES ik_sheets(id) ON DELETE CASCADE,
  line_date DATE NOT NULL,
  label TEXT NOT NULL,
  kms INTEGER NOT NULL,
  rate NUMERIC(6, 3) NOT NULL,
  amount NUMERIC(10, 2) NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS ik_sheets_user_created ON ik_sheets(user_email, created_at DESC);
CREATE INDEX IF NOT EXISTS ik_sheet_lines_sheet ON ik_sheet_lines(sheet_id, sort_order);

-- Seed destinations (idempotent)
INSERT INTO ik_destinations (label, kms, category, weight) VALUES
  ('Boxing Center Minimes', 14, 'court', 100),
  ('Boxing Center Saint Cyprien', 8, 'court', 40),
  ('Boxing Center Balma', 32, 'court', 35),
  ('Boxing Center Portet', 38, 'court', 35),
  ('Boxing Center Ramonville', 44, 'court', 35),
  ('Boxing Center Etats-Unis', 32, 'court', 20),
  ('RDV Comptable Balma', 32, 'moyen', 8),
  ('Contrôle Distribution Boîte à pizzas Colomiers', 140, 'moyen', 25),
  ('Contrôle Distribution FORD', 160, 'moyen', 20),
  ('Contrôle distribution AD VALIDEM', 145, 'moyen', 15),
  ('Contrôle distribution7ème circonscription de la Haute-Garonne', 145, 'moyen', 10),
  ('Prospection client', 95, 'moyen', 12),
  ('Prospection locale Boxing Center Montauban', 107, 'moyen', 8),
  ('Prospection locale Boxing Center Albi', 154, 'moyen', 8),
  ('Prospection locale Boxing Center Montpellier', 484, 'long', 3),
  ('Prospection locale Boxing Center Bordeaux', 486, 'long', 3),
  ('RDV Fournisseur Gym Company Barcelone M.Pablo CONDE', 634, 'long', 2),
  ('RDV Fournisseur Rinkage Paris', 1352, 'long', 1)
ON CONFLICT (label, kms) DO NOTHING;
