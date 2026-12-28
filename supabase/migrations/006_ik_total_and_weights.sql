-- Total IK = km du mois x 0,446, arrondi une fois.
-- Frequences : moins de Colomiers et de RDV comptable, plus de boites aux lettres et de prospection client.

UPDATE ik_sheets
SET total_eur = ROUND((total_km * 446)::numeric / 1000, 2)
WHERE deleted_at IS NULL;

UPDATE ik_destinations SET weight = 6
WHERE label = 'Contrôle Distribution Boîte à pizzas Colomiers' AND deleted_at IS NULL;

UPDATE ik_destinations SET weight = 24
WHERE label = 'Contrôle distribution boîtes aux lettres' AND deleted_at IS NULL;

UPDATE ik_destinations SET weight = 12
WHERE label = 'RDV Comptable Balma' AND deleted_at IS NULL;

UPDATE ik_destinations SET weight = 4
WHERE label = 'Rdv Comptable' AND deleted_at IS NULL;

UPDATE ik_destinations SET weight = 24
WHERE label = 'Prospection client' AND deleted_at IS NULL;
