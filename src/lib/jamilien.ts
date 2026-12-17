/** Calendrier jamilien : 12 mois de 30 jours, plus le jour du renouveau (mois 0). */
export const MOIS = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
export const NOMS_MOIS = ["Flocande", "Glaçande", "Grivrande", "Rosil", "Tulil", "Lavil", "Charbis", "Pyris", "Lavis", "Tigote", "Marote", "Plevote"];

/** Date affichée : JJ/MM/AAAA avec le mois en chiffres romains, ex. 2/XII/309. */
export function dateJamilienne(e: { year: number; month?: number | null; day?: number | null }) {
  const m = e.month;
  if (m === 0) return `Renouveau/${e.year}`;
  if (m == null || m < 1 || m > 12) return String(e.year);
  return e.day ? `${e.day}/${MOIS[m - 1]}/${e.year}` : `${MOIS[m - 1]}/${e.year}`;
}

/** Ordre chronologique : année, puis mois, puis jour (inconnus en premier). */
export function compareDates(a: { year: number; month?: number | null; day?: number | null }, b: typeof a) {
  return a.year - b.year || (a.month ?? -1) - (b.month ?? -1) || (a.day ?? 0) - (b.day ?? 0);
}
