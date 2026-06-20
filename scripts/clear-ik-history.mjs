/**
 * Vide l'historique IK dans Supabase (ik_sheets → ik_sheet_lines en cascade).
 *
 * Usage :
 *   node scripts/clear-ik-history.mjs              → tout supprimer
 *   node scripts/clear-ik-history.mjs user@mail.fr → un seul utilisateur
 *
 * Lit .env.local (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY).
 */
import { createClient } from '@supabase/supabase-js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function loadEnvLocal() {
  const envPath = path.join(__dirname, '..', '.env.local');
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

loadEnvLocal();

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const emailFilter = process.argv[2]?.trim();

if (!url || !key) {
  console.error('Manque SUPABASE_URL ou SUPABASE_SERVICE_ROLE_KEY (.env.local ou variables d\'environnement).');
  process.exit(1);
}

const sb = createClient(url, key);

let query = sb.from('ik_sheets').delete({ count: 'exact' });
if (emailFilter) query = query.eq('user_email', emailFilter);

const { error, count } = await query;

if (error) {
  console.error('Erreur:', error.message);
  process.exit(1);
}

const scope = emailFilter ? `pour ${emailFilter}` : '(tous les utilisateurs)';
console.log(`Historique IK vidé ${scope} : ${count ?? 0} fiche(s) supprimée(s).`);
