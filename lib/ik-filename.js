const MONTH_LABELS = [
  'Janvier',
  'Février',
  'Mars',
  'Avril',
  'Mai',
  'Juin',
  'Juillet',
  'Août',
  'Septembre',
  'Octobre',
  'Novembre',
  'Décembre',
];

/**
 * Nom de fichier aligné sur les PDF historiques : « Fiche IK G CESSAC Février 2026.pdf »
 * @param {number} year
 * @param {number} month 1-12
 */
export function ikPdfFilename(year, month) {
  const label = MONTH_LABELS[month - 1] || 'Mois';
  return `Fiche IK G CESSAC ${label} ${year}.pdf`;
}
