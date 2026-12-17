"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "@/components/icons";

/* Nuages : des bouquets d'ellipses blanches, rendus « cotonneux » par un filtre de turbulence. */
function rng(seed: number) {
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
}
function bouquet(seed: number, n: number, w: number, h: number) {
  const r = rng(seed);
  return Array.from({ length: n }, () => {
    const x = r() * w;
    const bord = Math.min(x, w - x) / (w / 2); // plus haut au milieu, plus bas sur les bords
    const rx = 30 + r() * 90;
    return { cx: x, cy: h - (r() * h * 0.55 * (0.35 + bord)) - rx * 0.3, rx, ry: rx * (0.55 + r() * 0.3) };
  });
}

function Mer({ seed, className }: { seed: number; className: string }) {
  const W = 2400, H = 260;
  const e = bouquet(seed, 140, W, H);
  return (
    <svg className={className} viewBox={`0 0 ${W} ${H + 200}`} preserveAspectRatio="none" overflow="visible" aria-hidden="true">
      <g filter="url(#pt-coton)">
        <rect x="-50" y={H - 10} width={W + 100} height="300" fill="url(#pt-ventre)" />
        {e.map((c, i) => (
          <ellipse key={i} {...c} fill="url(#pt-boule)" />
        ))}
      </g>
    </svg>
  );
}

const PASSANTS = [
  { l: -10, t: 0, w: 70, d: 0 },
  { l: 40, t: 18, w: 80, d: 0.15 },
  { l: 5, t: 40, w: 95, d: 0.3 },
  { l: 55, t: 60, w: 70, d: 0.45 },
  { l: -20, t: 78, w: 90, d: 0.6 },
  { l: 30, t: 95, w: 100, d: 0.75 },
];

export function Pantheon({ titre, lignes }: { titre: string; lignes: string[] }) {
  const router = useRouter();
  const [vite, setVite] = useState(false);
  const [fini, setFini] = useState(false);
  useEffect(() => {
    const calme = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t = setTimeout(() => setFini(true), calme ? 800 : 8600);
    return () => clearTimeout(t);
  }, []);
  const passer = () => !fini && (setVite(true), setFini(true));

  return (
    <main className={`pt${vite ? " vite" : ""}${fini ? " fini" : ""}`} onClick={passer}>
      <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
        <defs>
          <filter id="pt-coton" x="-10%" y="-40%" width="120%" height="180%">
            <feTurbulence type="fractalNoise" baseFrequency=".011" numOctaves="4" seed="7" result="bruit" />
            <feDisplacementMap in="SourceGraphic" in2="bruit" scale="70" xChannelSelector="R" yChannelSelector="G" result="d" />
            <feGaussianBlur in="d" stdDeviation="3" />
          </filter>
          <radialGradient id="pt-boule" cx="45%" cy="30%" r="70%">
            <stop offset="0" stopColor="#fffdf7" />
            <stop offset=".55" stopColor="#fbefe0" />
            <stop offset="1" stopColor="#d9cfe0" />
          </radialGradient>
          <linearGradient id="pt-ventre" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f6eadb" />
            <stop offset="1" stopColor="#e2dbe8" />
          </linearGradient>
        </defs>
      </svg>

      {/* Le ciel et le monde au-dessus des nuages */}
      <div className="pt-ciel" aria-hidden="true">
        <div className="pt-rayons" />
      </div>
      <div className="pt-monde">
        <div className="pt-halo" aria-hidden="true" />
        <Mer seed={11} className="pt-mer pt-mer-loin" />
        <section className="pt-stele" aria-label="La stèle">
          <div className="pt-gravure">
            <Logo style={{ width: 26, height: 62, color: "#b08a3c" }} />
            <h1>{titre}</h1>
            <div className="pt-filet" aria-hidden="true">
              <span>◆</span>
            </div>
            {lignes.map((l, i) => (
              <p key={i}>{l}</p>
            ))}
          </div>
        </section>
        <Mer seed={29} className="pt-mer pt-mer-pres" />
        <Mer seed={47} className="pt-mer pt-mer-bas" />
      </div>

      {/* Le bureau et le livre, dont le lecteur s'éloigne */}
      <div className="pt-bureau" aria-hidden="true">
        <div className="pt-livre">
          <div className="pt-page g">
            <i />
            <i />
            <i />
            <i />
            <i />
            <i />
          </div>
          <div className="pt-page d">
            <i />
            <i />
            <i />
            <i />
            <i />
          </div>
        </div>
      </div>

      {/* Les nuages que l'on traverse en s'envolant */}
      <div className="pt-traversee" aria-hidden="true">
        {PASSANTS.map((c, i) => (
          <span key={i} style={{ left: `${c.l}%`, top: `${c.t * 1.6 - 40}vh`, width: `${c.w}vw`, animationDelay: `${c.d}s` }} />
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
