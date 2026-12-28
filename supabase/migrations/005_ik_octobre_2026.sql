-- Trajet vu sur la fiche IK octobre 2026.
INSERT INTO ik_destinations (label, kms, category, weight)
VALUES ('Rdv Comptable', 32, 'court', 8)
ON CONFLICT (label, kms) DO UPDATE
SET
  category = 'court',
  weight = 8,
  deleted_at = NULL;
