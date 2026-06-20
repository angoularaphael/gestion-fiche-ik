/**
 * Lit les PDF IK dans gestion-fiche/, extrait les trajets et met à jour data/destinations.json
 * Usage: npm run import:pdf
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import pdf from 'pdf-parse';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');
const DATA_FILE = path.join(ROOT, 'data', 'destinations.json');
const PDF_DIR = ROOT;

function categorize(kms) {
  if (kms <= 50) return 'court';
  if (kms <= 200) return 'moyen';
  return 'long';
}

function weightFor(category, kms) {
  if (category === 'court') return kms <= 14 ? 100 : 35;
  if (category === 'moyen') return 15;
  if (kms >= 1000) return 1;
  if (kms >= 400) return 3;
  return 5;
}

const LINE_RE = /^(\d{2}\/\d{2}\/\d{4})(.+?)(\d+)0,446[\d,]+[\d,]+/;

function parseLine(line) {
  const m = line.match(LINE_RE);
  if (!m) return null;
  const label = m[2].trim();
  const kms = parseInt(m[3], 10);
  if (!label || !kms || /TOTAL|NOM|Véhicule|MERCEDES|Puissance/i.test(label)) return null;
  if (/^\d+$/.test(label) || label.length < 4) return null;
  return { label, kms };
}

async function extractFromPdf(filePath) {
  const buf = fs.readFileSync(filePath);
  const { text } = await pdf(buf);
  const trips = [];
  for (const line of text.split('\n')) {
    const trip = parseLine(line.trim());
    if (trip) trips.push(trip);
  }
  return trips;
}

function dedupeTrips(allTrips) {
  const byLabel = new Map();
  for (const { label, kms } of allTrips) {
    if (!byLabel.has(label)) {
      byLabel.set(label, { label, kms: [kms], count: 1 });
    } else {
      const e = byLabel.get(label);
      e.kms.push(kms);
      e.count += 1;
    }
  }

  return [...byLabel.values()].map((e) => {
    const avgKms = Math.round(e.kms.reduce((a, b) => a + b, 0) / e.kms.length);
    const category = categorize(avgKms);
    return {
      label: e.label,
      kms: avgKms,
      category,
      weight: weightFor(category, avgKms),
    };
  });
}

async function main() {
  const files = fs
    .readdirSync(PDF_DIR)
    .filter((f) => f.toLowerCase().endsWith('.pdf') && f.toLowerCase().includes('ik'));

  let allTrips = [];
  if (files.length) {
    for (const f of files) {
      const trips = await extractFromPdf(path.join(PDF_DIR, f));
      console.log(`${f}: ${trips.length} lignes`);
      allTrips = allTrips.concat(trips);
    }
  } else {
    console.warn('Aucun PDF trouvé — conservation du seed existant si présent.');
    if (fs.existsSync(DATA_FILE)) {
      console.log('Seed actuel:', DATA_FILE);
      return;
    }
  }

  const destinations = dedupeTrips(allTrips).sort((a, b) => b.weight - a.weight);
  if (!destinations.length) {
    console.warn('Aucune ligne extraite — seed existant conservé.');
    return;
  }
  const existing = fs.existsSync(DATA_FILE)
    ? JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'))
    : { profile: { name: 'GUILLAUME CESSAC', vehicle: 'MERCEDES C200', cv: 7, rate: 0.446 } };

  const output = {
    profile: existing.profile,
    destinations,
    importedAt: new Date().toISOString(),
    sourceFiles: files,
  };

  fs.writeFileSync(DATA_FILE, JSON.stringify(output, null, 2), 'utf8');
  console.log(`\n${destinations.length} destinations uniques → ${DATA_FILE}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
