/** Bareme IK : 0,446 euro / km. Le total se calcule sur les km du mois, pas ligne par ligne. */
export const IK_RATE = 0.446;

export function round2(n) {
  return Math.round(Number(n) * 100) / 100;
}

function rateOrDefault(rate) {
  const n = Number(rate);
  return Number.isFinite(n) && n > 0 ? n : IK_RATE;
}

/** Montant affiche sur une ligne (arrondi au centime). */
export function lineAmount(kms, rate = IK_RATE) {
  const km = Number(kms) || 0;
  const r = rateOrDefault(rate);
  if (r === IK_RATE) return Math.round((km * 446) / 10) / 100;
  return round2(km * r);
}

/** Total a payer : km du mois x 0,446, arrondi une seule fois. */
export function monthTotal(totalKm, rate = IK_RATE) {
  const km = Number(totalKm) || 0;
  const r = rateOrDefault(rate);
  if (r === IK_RATE) return Math.round((km * 446) / 10) / 100;
  return round2(km * r);
}
