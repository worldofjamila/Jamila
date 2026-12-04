/** Règles de la fiche : 5 caractéristiques, 15 compétences (somme de deux caractéristiques, ×2 sur la diagonale), +15 si « exp. » est cochée. */
export const STATS: [string, string][] = [
  ["Physique", "#8a2b22"],
  ["Social", "#2f5a86"],
  ["Mental", "#6a3f86"],
  ["Observation", "#3d6b3a"],
  ["Endurance", "#8a6a1c"],
];

export const SKILLS: (string | undefined)[][] = [
  ["Force", "Intimidation", "Artisanat", "Viser", "Agilité"],
  [, "Charisme", "Psychologie", "Persuasion", "Négociation"],
  [, , "Intelligence", "Magie", "Volonté"],
  [, , , "Recherche", "Instinct"],
  [, , , , "Endurance"],
];

export const EXP_BONUS = 15;

/** Bonus ou malus propre à une case, rangé dans la liste « exp » sous la forme « m:0-3:+5 ». */
export function skillMod(exp: string[], i: number, j: number) {
  const tag = `m:${i}-${j}:`;
  const m = exp.find((x) => x.startsWith(tag));
  return m ? parseInt(m.slice(tag.length), 10) || 0 : 0;
}

export function withSkillMod(exp: string[], i: number, j: number, v: number) {
  const tag = `m:${i}-${j}:`;
  const rest = exp.filter((x) => !x.startsWith(tag));
  return v ? [...rest, `${tag}${v > 0 ? "+" : ""}${v}`] : rest;
}

export function skillValue(stats: number[], i: number, j: number, exp: string[]) {
  return (stats[i] ?? 0) + (stats[j] ?? 0) + (exp.includes(`${i}-${j}`) ? EXP_BONUS : 0) + skillMod(exp, i, j);
}
