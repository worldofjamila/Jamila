import type { Metadata } from "next";
import { Pantheon, type Rang } from "./Pantheon";
import "./pantheon.css";

// Page secrète du jeu de piste : on y arrive par le losange bleu sous le titre de la page « La Magie ».
// Aucun autre lien du site n'y mène, et elle n'est pas indexée par les moteurs de recherche.
export const metadata: Metadata = {
  title: "Le Panthéon",
  robots: { index: false, follow: false },
};

/* Tableau gravé sur la stèle : 29 rangs, numérotés de 1 (en haut) à 29, chacun avec un nom et une puissance.
   Comme le dépôt est public, la vraie liste se met dans les variables d'environnement de Vercel :
   PANTHEON_STELE contient une ligne par rang, dans l'ordre, au format « Prénom Nom | puissance ».
   Un nom vide ou « ??? » s'affiche « ??? » (personnage inconnu). PANTHEON_TITRE change le titre.
   Sans variable, la stèle affiche 29 rangs provisoires. */
const TITRE = "Le Panthéon";
const RANGS = 29;

function lireStele(brut: string): Rang[] {
  const lignes = brut.replace(/\\n/g, "\n").split("\n").map((l) => l.trim()).filter(Boolean);
  return Array.from({ length: RANGS }, (_, i) => {
    const [nom = "", puissance = ""] = (lignes[i] ?? "").split(/\s*[|;\t]\s*/);
    return { nom: nom.trim() || "???", puissance: puissance.trim() || "?" };
  });
}

export const dynamic = "force-dynamic";

export default function PagePantheon() {
  const titre = process.env.PANTHEON_TITRE?.trim() || TITRE;
  return <Pantheon titre={titre} rangs={lireStele(process.env.PANTHEON_STELE ?? "")} />;
}
