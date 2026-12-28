# Gestion Fiche IK — Guillaume CESSAC

Générateur de fiches **indemnités kilométriques** avec interface chat, aligné sur [gestion-manager](https://github.com/angoularaphael/gestion-fiche-ik).

**Repo :** [github.com/angoularaphael/gestion-fiche-ik](https://github.com/angoularaphael/gestion-fiche-ik)

## Démarrage local

```bash
cd gestion-fiche
npm install
cp .env.example .env.local
# Renseigner NEXT_PUBLIC_SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY
npm run dev
```

→ [http://localhost:3010/login](http://localhost:3010/login)

**Super admin :** variables `SUPER_ADMIN_EMAIL` / `SUPER_ADMIN_PASSWORD` (voir `.env.example`).

## Supabase

Exécuter dans le SQL Editor (dans l'ordre) :

1. [`supabase/migrations/002_app_users.sql`](supabase/migrations/002_app_users.sql) — comptes administrateurs
2. [`supabase/migrations/001_ik.sql`](supabase/migrations/001_ik.sql) — trajets + fiches générées
3. [`supabase/migrations/003_ik_soft_delete.sql`](supabase/migrations/003_ik_soft_delete.sql) — suppression réversible de l'historique
4. [`supabase/migrations/004_ik_destinations_update.sql`](supabase/migrations/004_ik_destinations_update.sql) — retrait Balma, boîtes aux lettres, km variables
5. [`supabase/migrations/005_ik_octobre_2026.sql`](supabase/migrations/005_ik_octobre_2026.sql) — trajet Rdv Comptable vu sur octobre 2026
6. [`supabase/migrations/006_ik_total_and_weights.sql`](supabase/migrations/006_ik_total_and_weights.sql) — total sur les km du mois, frequences des trajets

## Utilisation

1. Connexion sur `/login`
2. Assistant IK sur `/admin` — ex. *« Fiche IK de mai »*, *« juin autour de 600 euros »*
3. Super admin : `/admin/utilisateurs` pour créer des comptes client

## Import PDF

```bash
npm run import:pdf
```

Met à jour [`data/destinations.json`](data/destinations.json) depuis les PDF du dossier.

## Déploiement Vercel

1. Pousser le code sur [gestion-fiche-ik](https://github.com/angoularaphael/gestion-fiche-ik)
2. Importer le repo dans Vercel (root directory : `gestion-fiche` si monorepo, ou racine du repo)
3. Variables d'environnement :

| Variable | Description |
|----------|-------------|
| `NEXT_PUBLIC_SITE_URL` | URL Vercel du site |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Clé service role |
| `SESSION_SECRET` | Secret JWT session |
| `SUPER_ADMIN_EMAIL` | `angoularaphael05@gmail.com` |
| `SUPER_ADMIN_PASSWORD` | Mot de passe super admin |

4. Deploy

## Variables

| Variable | Description |
|----------|-------------|
| `SUPER_ADMIN_EMAIL` | Super administrateur (env uniquement) |
| `SUPER_ADMIN_PASSWORD` | Mot de passe super admin |
| `SESSION_SECRET` | Signature cookie `bc_session` |
