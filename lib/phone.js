/** Format international sans + (ex. 33612345678). */

export function normalizePhone(input) {
  if (!input) return '';
  const raw = String(input).split('@')[0].split(':')[0];
  let normalized = raw.replace(/\D/g, '');
  if (normalized.startsWith('00')) normalized = normalized.slice(2);
  if (normalized.length < 10 || normalized.length > 15) return '';
  return normalized;
}
