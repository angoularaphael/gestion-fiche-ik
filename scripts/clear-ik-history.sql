-- Vider l'historique des téléchargements IK (toutes les fiches + lignes)
-- Exécuter dans Supabase → SQL Editor
-- ik_sheet_lines est supprimé en cascade (ON DELETE CASCADE)

-- Tout l'historique :
DELETE FROM ik_sheets;

-- Un seul utilisateur (remplacer l'email) :
-- DELETE FROM ik_sheets WHERE user_email = 'guillaume@example.com';
