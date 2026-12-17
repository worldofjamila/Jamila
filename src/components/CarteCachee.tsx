"use client";
import { useEffect } from "react";
import { createPortal } from "react-dom";

/** Jeu de piste des Sceaux Jumeaux : les cartes cachées dans le site, ouvertes en grand comme le vieux papier de l'À propos. */
export const CARTES = {
  1: { src: "/tex/sceaux/carte-1.png", alt: "Un sceau : deux âmes liées à la même tige" },
  3: { src: "/tex/sceaux/carte-3.png", alt: "La couronne : l'étage de la première âme" },
  4: { src: "/tex/sceaux/carte-4.png", alt: "L'aile droite : les portes de la première âme" },
  5: { src: "/tex/sceaux/carte-5.png", alt: "L'aile gauche : les escaliers de la seconde âme" },
  6: { src: "/tex/sceaux/carte-6.png", alt: "La racine : la chambre de la seconde âme" },
} as const;

export function CarteCachee({ n, onClose }: { n: keyof typeof CARTES; onClose: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  }, [onClose]);
  const c = CARTES[n];
  return createPortal(
    <div className="fragm-lb" role="dialog" aria-modal="true" aria-label="Vieux papier" onClick={onClose}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={c.src} alt={c.alt} />
    </div>,
    document.fullscreenElement ?? document.body,
  );
}
