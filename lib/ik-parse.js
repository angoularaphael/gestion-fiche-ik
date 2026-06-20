const MONTHS = {
  janvier: 1,
  janv: 1,
  fevrier: 2,
  février: 2,
  fevr: 2,
  févr: 2,
  mars: 3,
  avril: 4,
  avr: 4,
  mai: 5,
  juin: 6,
  juillet: 7,
  juil: 7,
  aout: 8,
  août: 8,
  septembre: 9,
  sept: 9,
  octobre: 10,
  oct: 10,
  novembre: 11,
  nov: 11,
  decembre: 12,
  décembre: 12,
  déc: 12,
};

function normalize(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/**
 * Parse une demande en langage naturel.
 * @param {string} message
 * @returns {{ year: number, month: number, targetAmount?: number, intent: string }}
 */
export function parseIkRequest(message) {
  const raw = String(message || '').trim();
  const text = normalize(raw);
  const now = new Date();
  let year = now.getFullYear();
  let month = null;
  let targetAmount = null;

  const yearMatch = text.match(/\b(20\d{2})\b/);
  if (yearMatch) year = parseInt(yearMatch[1], 10);

  for (const [name, num] of Object.entries(MONTHS)) {
    const key = normalize(name);
    if (text.includes(key)) {
      month = num;
      break;
    }
  }

  const amountMatch =
    text.match(/(?:environ|autour|vers|a|à)\s*(\d{2,4})\s*(?:euros?|€)/) ||
    text.match(/(\d{2,4})\s*(?:euros?|€)/);
  if (amountMatch) {
    const val = parseInt(amountMatch[1], 10);
    if (val >= 100 && val <= 5000) targetAmount = val;
  }

  if (!month) {
    return {
      intent: 'help',
      year,
      month: null,
      targetAmount,
      error: 'Précisez le mois (ex. « fiche IK de mai » ou « octobre 2026 »).',
    };
  }

  return {
    intent: 'generate',
    year,
    month,
    targetAmount,
    raw,
  };
}

export function helpMessage() {
  return (
    'Je peux générer une fiche IK mensuelle pour Guillaume CESSAC.\n\n' +
    'Exemples :\n' +
    '• « Fiche IK de mai »\n' +
    '• « Génère la fiche IK octobre 2026 »\n' +
    '• « Fiche IK juin autour de 600 euros »\n\n' +
    'Les trajets sont tirés de votre historique, répartis sur les jours ouvrés (hors dimanches et fériés), au barème 0,446 €/km.'
  );
}

export function summaryReply(sheet, year, month, targetAmount) {
  const monthNames = [
    'janvier',
    'février',
    'mars',
    'avril',
    'mai',
    'juin',
    'juillet',
    'août',
    'septembre',
    'octobre',
    'novembre',
    'décembre',
  ];
  const name = monthNames[month - 1];
  let msg = `Fiche IK **${name} ${year}** générée.\n\n`;
  msg += `• ${sheet.lines.length} lignes de déplacement\n`;
  msg += `• ${sheet.totalKm} km au total\n`;
  msg += `• **${sheet.totalEur.toFixed(2).replace('.', ',')} €** d'indemnités\n`;
  if (targetAmount) {
    const diff = sheet.totalEur - targetAmount;
    msg += `• Cible demandée : ${targetAmount} € (${diff >= 0 ? '+' : ''}${diff.toFixed(0)} €)\n`;
  }
  msg += '\nTéléchargez le PDF ci-dessous ou demandez une nouvelle proposition (« régénère »).';
  return msg;
}
