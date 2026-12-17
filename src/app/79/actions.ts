"use server";
import { timingSafeEqual } from "node:crypto";

// Le mot de passe et la lettre ne sont PAS dans le code (le dépôt est public) :
// ils se règlent dans Vercel > Settings > Environment Variables.
//   PAGE79_MOT_DE_PASSE  ex. 2/XII/309 (majuscules, accents et espaces ignorés)
//   PAGE79_LETTRE        le texte chiffré de la lettre (retours à la ligne ou \n)
//   PAGE79_INDICE        facultatif : la phrase gravée autour du sceau

export type Lettre = { lignes: string; indice: string };
export type Reponse = { ok: true; lettre: Lettre } | { ok: false };

const norm = (v: string) =>
  v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, "").toUpperCase().replace(/^0+(?=\d)/, "");

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function murmurer(mot: string): Promise<Reponse> {
  const attendu = process.env.PAGE79_MOT_DE_PASSE;
  const essai = norm(String(mot ?? "").slice(0, 100));
  const a = Buffer.from(norm(attendu ?? ""));
  const b = Buffer.from(essai);
  const bon = !!attendu && essai.length > 0 && a.length === b.length && timingSafeEqual(a, b);
  if (!bon) {
    await pause(700); // freine les essais en rafale
    return { ok: false };
  }
  const lignes = (process.env.PAGE79_LETTRE ?? "").replace(/\\n/g, "\n").trim();
  const indice = (process.env.PAGE79_INDICE ?? "").trim();
  return { ok: true, lettre: { lignes, indice } };
}
