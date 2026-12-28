import { getWorkingDays, formatDateFr } from './ik-calendar.js';
import { getProfile, getDestinationList } from './destinations.js';

function round2(n) {
  return Math.round(n * 100) / 100;
}

function rand() {
  return Math.random();
}

function pickWeighted(pool) {
  const total = pool.reduce((s, d) => s + d.weight, 0);
  let r = rand() * total;
  for (const d of pool) {
    r -= d.weight;
    if (r <= 0) return d;
  }
  return pool[pool.length - 1];
}

function findMinimes(destinations) {
  return destinations.find((d) => d.label === 'Boxing Center Minimes') || destinations[0];
}

function isProspectionLocale(label) {
  return /prospection\s+loca/i.test(String(label || ''));
}

function countProspectionLocale(lines) {
  return lines.filter((l) => isProspectionLocale(l.label)).length;
}

function poolWithoutProspection(pool) {
  const filtered = pool.filter((d) => !isProspectionLocale(d.label));
  return filtered.length ? filtered : pool;
}

function pickDestination(pool, prospectionLocaleUsed, fallbackPool) {
  let available = pool;
  if (prospectionLocaleUsed >= 1) {
    available = poolWithoutProspection(pool);
    if (!available.length && fallbackPool) {
      available = poolWithoutProspection(fallbackPool);
    }
  }
  return pickWeighted(available);
}

function capProspectionLocale(lines, max = 1) {
  let kept = 0;
  return lines.filter((line) => {
    if (!isProspectionLocale(line.label)) return true;
    kept += 1;
    return kept <= max;
  });
}

function lineAmount(kms, rate) {
  return round2(kms * rate);
}

function lineKms(dest) {
  const min = Number(dest.kmsMin);
  const max = Number(dest.kmsMax);
  if (Number.isFinite(min) && Number.isFinite(max) && max >= min) {
    return min + Math.floor(rand() * (max - min + 1));
  }
  return dest.kms;
}

function sumLines(lines) {
  return {
    totalKm: lines.reduce((s, l) => s + l.kms, 0),
    totalEur: round2(lines.reduce((s, l) => s + l.amount, 0)),
  };
}

/**
 * @param {object} opts
 * @param {number} opts.year
 * @param {number} opts.month
 * @param {number} [opts.targetAmount]
 * @param {number} [opts.seed]
 */
export function generateSheet({ year, month, targetAmount, activeDayProb, allowLong }) {
  const profile = getProfile();
  const destinations = getDestinationList();
  const rate = profile.rate;
  const minimes = findMinimes(destinations);

  const isLight = targetAmount != null && targetAmount < 900;
  const dayProb = activeDayProb ?? (isLight ? 0.72 : 0.9);
  const longAllowed = allowLong ?? !isLight;

  const courts = destinations.filter((d) => d.category === 'court' && d.label !== minimes.label);
  const moyens = destinations.filter((d) => d.category === 'moyen');
  const longs = destinations.filter((d) => d.category === 'long');

  const workingDays = getWorkingDays(year, month);
  const lines = [];
  let longUsed = 0;
  let prospectionLocaleUsed = 0;
  const maxLong = longAllowed ? (isLight ? 0 : 1) : 0;

  for (const day of workingDays) {
    if (rand() > dayProb) continue;

    const dateStr = formatDateFr(day);
    lines.push({
      date: dateStr,
      label: minimes.label,
      kms: minimes.kms,
      rate,
      amount: lineAmount(minimes.kms, rate),
    });

    const extraCount = rand() < 0.35 ? 2 : 1;
    for (let i = 0; i < extraCount; i++) {
      let pool;
      const roll = rand();
      if (longUsed < maxLong && roll < 0.08 && longs.length) {
        pool = longs;
        longUsed += 1;
      } else if (roll < 0.45 && moyens.length) {
        pool = moyens;
      } else {
        pool = courts;
      }

      const dest = pickDestination(pool, prospectionLocaleUsed, courts);
      if (isProspectionLocale(dest.label)) prospectionLocaleUsed += 1;
      const kms = lineKms(dest);
      lines.push({
        date: dateStr,
        label: dest.label,
        kms,
        rate,
        amount: lineAmount(kms, rate),
      });
    }
  }

  const capped = capProspectionLocale(lines);
  capped.sort((a, b) => {
    const [da, ma, ya] = a.date.split('/').map(Number);
    const [db, mb, yb] = b.date.split('/').map(Number);
    return new Date(ya, ma - 1, da) - new Date(yb, mb - 1, db);
  });

  return { lines: capped, profile, ...sumLines(capped) };
}

function removeExpensiveLines(lines, rate, count = 1) {
  const sorted = [...lines]
    .map((l, i) => ({ ...l, i }))
    .filter((l) => l.label !== 'Boxing Center Minimes')
    .sort((a, b) => b.amount - a.amount);
  const toRemove = new Set(sorted.slice(0, count).map((l) => l.i));
  return lines.filter((_, i) => !toRemove.has(i));
}

function addCheapDay(lines, year, month, rate, destinations, minimes) {
  const used = new Set(lines.map((l) => l.date));
  const days = getWorkingDays(year, month).filter((d) => !used.has(formatDateFr(d)));
  if (!days.length) return lines;

  const day = days[Math.floor(rand() * days.length)];
  const dateStr = formatDateFr(day);
  const courts = destinations.filter((d) => d.category === 'court' && d.label !== minimes.label);
  const moyens = destinations.filter((d) => d.category === 'moyen');
  const prospectionLocaleUsed = countProspectionLocale(lines);
  const pool = rand() < 0.3 && moyens.length ? moyens : courts;
  const extra = pickDestination(pool, prospectionLocaleUsed, courts);
  const extraKms = lineKms(extra);

  const next = [
    ...lines,
    {
      date: dateStr,
      label: minimes.label,
      kms: minimes.kms,
      rate,
      amount: lineAmount(minimes.kms, rate),
    },
    {
      date: dateStr,
      label: extra.label,
      kms: extraKms,
      rate,
      amount: lineAmount(extraKms, rate),
    },
  ];

  return capProspectionLocale(
    next.sort((a, b) => {
    const [da, ma, ya] = a.date.split('/').map(Number);
    const [db, mb, yb] = b.date.split('/').map(Number);
    return new Date(ya, ma - 1, da) - new Date(yb, mb - 1, db);
    })
  );
}

/**
 * Génère une fiche en visant un montant mensuel (ex. ~600 €).
 */
export function generateSheetWithTarget({ year, month, targetAmount }) {
  const profile = getProfile();
  const destinations = getDestinationList();
  const minimes = findMinimes(destinations);
  const rate = profile.rate;

  let best = null;
  let bestDiff = Infinity;

  for (let attempt = 0; attempt < 80; attempt++) {
    const prob = 0.55 + rand() * 0.25;
    let sheet = generateSheet({
      year,
      month,
      targetAmount,
      activeDayProb: prob,
      allowLong: false,
    });

    let { totalEur } = sumLines(sheet.lines);

    for (let guard = 0; guard < 30 && totalEur > targetAmount + 80; guard++) {
      sheet.lines = removeExpensiveLines(sheet.lines, rate, 1);
      totalEur = sumLines(sheet.lines).totalEur;
    }

    for (let guard = 0; guard < 30 && totalEur < targetAmount - 80; guard++) {
      sheet.lines = addCheapDay(sheet.lines, year, month, rate, destinations, minimes);
      totalEur = sumLines(sheet.lines).totalEur;
    }

    const totals = sumLines(sheet.lines);
    sheet = { ...sheet, ...totals };
    const diff = Math.abs(totals.totalEur - targetAmount);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = sheet;
    }
    if (diff <= 50) break;
  }

  return best || generateSheet({ year, month, targetAmount });
}

/**
 * Point d'entrée principal.
 */
export function buildIkSheet({ year, month, targetAmount }) {
  if (targetAmount != null && targetAmount > 0) {
    return generateSheetWithTarget({ year, month, targetAmount });
  }
  return generateSheet({ year, month });
}
