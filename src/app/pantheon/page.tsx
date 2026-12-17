import type { Metadata } from "next";
import { Pantheon } from "./Pantheon";
import "./pantheon.css";

// Page secrète du jeu de piste : on y arrive par le losange bleu sous le titre de la page « La Magie ».
// Aucun autre lien du site n'y mène, et elle n'est pas indexée par les moteurs de recherche.
export const metadata: Metadata = {
  title: "Le Panthéon",
  robots: { index: false, follow: false },
};

/* Texte gravé sur la stèle. Comme le dépôt est public, le vrai texte se met de préférence dans les variables
   d'environnement de Vercel (PANTHEON_TITRE, et PANTHEON_STELE où chaque ligne devient un paragraphe).
   Sans elles, la stèle affiche le texte provisoire ci-dessous. */
const TITRE = "Le Panthéon";
const LIGNES = ["Ici reposeront les mots gravés sur la stèle.", "Ce texte est provisoire : il attend d’être écrit."];

export const dynamic = "force-dynamic";

export default function PagePantheon() {
  const titre = process.env.PANTHEON_TITRE?.trim() || TITRE;
  const stele = (process.env.PANTHEON_STELE ?? "").replace(/\\n/g, "\n").split("\n").map((l) => l.trim()).filter(Boolean);
  return <Pantheon titre={titre} lignes={stele.length ? stele : LIGNES} />;
}
