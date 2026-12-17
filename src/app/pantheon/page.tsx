import type { Metadata } from "next";
import { Pantheon, type Rang } from "./Pantheon";
import "./pantheon.css";

// Page secrète du jeu de piste : on y arrive par le losange bleu sous le titre de la page « La Magie ».
// Aucun autre lien du site n'y mène, et elle n'est pas indexée par les moteurs de recherche.
export const metadata: Metadata = {
  title: "Le Panthéon",
  robots: { index: false, follow: false },
};

/* Liste gravée sur la stèle : 29 rangs, du 1 (en haut) au 29, chacun avec un nom et une puissance.
   Les noms des personnages encore inconnus restent « ??? ».
   La variable d'environnement PANTHEON_STELE, si elle existe, remplace cette liste : une ligne par rang, dans l'ordre,
   au format « Nom Prénom | puissance ». PANTHEON_TITRE change le titre. */
const TITRE = "Le Panthéon";
const RANGS = 29;
const STELE = `Le Maître | 7560999
Mawn Gaaniate | 950000
Davagas Minio | 275000
??? | 87500
??? | 79000
??? | 27800
??? | 17080
??? | 11560
??? | 7009
??? | 5069
Amariwick | 2267
Béhéthor | 2260
Riopse Noémie | 1680
??? | 1570
??? | 1404
??? | 1309
??? | 1307
??? | 756
Vakrham | 510
??? | 507
Inoski Raja | 500
Luxurius | 490
??? | 372
Goberule | 350
??? | 290
??? | 257
??? | 256
??? | 256
Feurouge Aagride | 251`;

/** 7560999 → « 7 560 999 », plus lisible gravé dans la pierre. */
function grouper(v: string) {
  return /^\d+$/.test(v) ? v.replace(/\B(?=(\d{3})+$)/g, "\u202f") : v;
}

function lireStele(brut: string): Rang[] {
  const lignes = brut.replace(/\\n/g, "\n").split("\n").map((l) => l.trim()).filter(Boolean);
  return Array.from({ length: RANGS }, (_, i) => {
    const [nom = "", puissance = ""] = (lignes[i] ?? "").split(/\s*[|;\t]\s*/);
    return { nom: nom.trim() || "???", puissance: grouper(puissance.trim()) || "?" };
  });
}

export const dynamic = "force-dynamic";

export default function PagePantheon() {
  const titre = process.env.PANTHEON_TITRE?.trim() || TITRE;
  return <Pantheon titre={titre} rangs={lireStele(process.env.PANTHEON_STELE?.trim() || STELE)} />;
}
