"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "@/components/icons";

const NUAGES = [
  { src: "/tex/pantheon/nuage-1.webp", l: -25, t: -10, w: 120, d: 0 },
  { src: "/tex/pantheon/nuage-2.webp", l: 30, t: 20, w: 110, d: 0.12 },
  { src: "/tex/pantheon/nuage-3.webp", l: -10, t: 50, w: 140, d: 0.25 },
  { src: "/tex/pantheon/nuage-1.webp", l: 40, t: 75, w: 120, d: 0.38 },
];

export function Pantheon({ titre, lignes }: { titre: string; lignes: string[] }) {
  const router = useRouter();
  const [vite, setVite] = useState(false);
  const [fini, setFini] = useState(false);
  useEffect(() => {
    const calme = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t = setTimeout(() => setFini(true), calme ? 800 : 6600);
    return () => clearTimeout(t);
  }, []);
  const passer = () => !fini && (setVite(true), setFini(true));

  return (
    <main className={`pt${vite ? " vite" : ""}${fini ? " fini" : ""}`} onClick={passer}>
      {/* Le ciel au-dessus des nuages */}
      <div className="pt-ciel" aria-hidden="true">
        <div className="pt-rayons" />
      </div>
      <div className="pt-monde">
        <div className="pt-halo" aria-hidden="true" />
        <div className="pt-mer pt-mer-loin" aria-hidden="true" />
        <section className="pt-stele" aria-label="La stèle">
          <div className="pt-gravure">
            <Logo style={{ width: 26, height: 62, color: "#9a7634" }} />
            <h1>{titre}</h1>
            <div className="pt-filet" aria-hidden="true">
              <span>◆</span>
            </div>
            {lignes.map((l, i) => (
              <p key={i}>{l}</p>
            ))}
          </div>
        </section>
        <div className="pt-mer pt-mer-pres" aria-hidden="true" />
      </div>

      {/* Les derniers nuages que l'on traverse en s'élevant */}
      <div className="pt-traversee" aria-hidden="true">
        {NUAGES.map((c, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={i} src={c.src} alt="" style={{ left: `${c.l}vw`, top: `${c.t}vh`, width: `${c.w}vw`, animationDelay: `${c.d}s` }} />
        ))}
      </div>
      <div className="pt-blanc" aria-hidden="true" />

      <button
        className="pt-retour"
        onClick={(e) => {
          e.stopPropagation();
          if (history.length > 1) router.back();
          else router.push("/encyclopedie");
        }}
      >
        Redescendre vers le livre
      </button>
    </main>
  );
}
