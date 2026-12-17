import type { Metadata } from "next";
import { Sceau, type SceauData } from "@/components/Sceau";
import { Porte79 } from "./Porte79";
import "./porte79.css";

// Page cachée du jeu de piste : on n'y arrive qu'en tapant l'adresse /79.
// Aucun lien du site n'y mène, et elle n'est pas indexée par les moteurs de recherche.
export const metadata: Metadata = {
  title: "Le secret de Minio",
  robots: { index: false, follow: false },
};

// Le message chiffré, sceau par sceau (le texte clair n'est volontairement pas dans le code).
const MESSAGE: SceauData[] = [
  [2, 0, 1, 2], [2, 1, 1, 2], [2, 2, 4, 2], [1, 0, 0, 0], [2, 5, 0, 3], [0, 4, 4, 2], [3, 2, 2, 1],
  [4, 2, 3, 0], [0, 4, 0, 2], [2, 5, 0, 4], [3, 1, 4, 2], [0, 3, 0, 4], [2, 3, 3, 2], [1, 2, 3, 0],
  [4, 2, 3, 0], [0, 0, 4, 2], [2, 1, 0, 0], [1, 2, 3, 0], [3, 0, 0, 0], [2, 1, 0, 2], [0, 4, 4, 2],
];

export default function Page79() {
  const lignes = [MESSAGE.slice(0, 7), MESSAGE.slice(7, 14), MESSAGE.slice(14)];
  return (
    <Porte79
      sceaux={
        <div className="p79-sceaux" role="img" aria-label="Message chiffré, vingt et un sceaux">
          {lignes.map((l, i) => (
            <div key={i} className="p79-ligne">
              {l.map((s, j) => (
                <Sceau key={j} s={s} />
              ))}
            </div>
          ))}
        </div>
      }
    />
  );
}
