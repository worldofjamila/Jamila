"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Logo } from "@/components/icons";
import { NOIR, RECIT, ecriture, redescendre } from "@/components/enc/envolPantheon";

export type Rang = { nom: string; puissance: string };

const MERITE =
  "Le mérite est calculé en fonction de la puissance magique développée ou octroyée. Ici, 1 de puissance représente la puissance d’un membre de la Garde d’Ébène.";

const NUAGES = [
  { src: "/tex/pantheon/nuage-1.webp", l: -25, t: -10, w: 120, d: 0 },
  { src: "/tex/pantheon/nuage-2.webp", l: 30, t: 20, w: 110, d: 0.12 },
  { src: "/tex/pantheon/nuage-3.webp", l: -10, t: 50, w: 140, d: 0.25 },
  { src: "/tex/pantheon/nuage-1.webp", l: 40, t: 75, w: 120, d: 0.38 },
];

// Nuages flottant dans le ciel, autour du temple (loin : derrière lui ; sinon devant).
const NUEES = [
  { src: "/tex/pantheon/nuage-2.webp", l: -70, t: 6, w: 80, d: 70, loin: true },
  { src: "/tex/pantheon/nuage-3.webp", l: 75, t: 2, w: 90, d: 90, loin: true },
  { src: "/tex/pantheon/nuage-1.webp", l: 8, t: 30, w: 32, d: 60, loin: true },
  { src: "/tex/pantheon/nuage-2.webp", l: 62, t: 36, w: 30, d: 75, loin: true },
  { src: "/tex/pantheon/nuage-1.webp", l: -40, t: 30, w: 50, d: 80, loin: true },
  { src: "/tex/pantheon/nuage-3.webp", l: 110, t: 28, w: 55, d: 65, loin: true },
  { src: "/tex/pantheon/nuage-1.webp", l: -55, t: 62, w: 75, d: 55, loin: false },
  { src: "/tex/pantheon/nuage-3.webp", l: 78, t: 60, w: 80, d: 60, loin: false },
];

// Colonnades intérieures, de part et d'autre de la stèle : plus elles sont proches, plus elles sont grandes et sombres.
// Perspective simple : horizon à 45 vh, mur du fond entre 15 vh (plafond) et 80 vh (sol).
const COLONNES = [1, 1.7, 2.8].flatMap((f, i) =>
  [-1, 1].map((cote) => ({ x: cote * 60 * f - (cote < 0 ? 9 * f : 0), w: 9 * f, h: 65 * f, b: 20 - 35 * (f - 1), l: 1 - i * 0.14 })),
);

export function Pantheon({ titre, rangs }: { titre: string; rangs: Rang[] }) {
  const router = useRouter();
  const [vite, setVite] = useState(false);
  const [fini, setFini] = useState(false);
  // Infobulle du mérite : placée au-dessus de la puissance survolée, ou en dessous pour les premiers rangs
  const [merite, setMerite] = useState<{ y: number; dessus: boolean } | null>(null);
  const montrerMerite = (e: React.SyntheticEvent) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>(".pt-puissance");
    if (!el) return setMerite(null);
    const dessus = el.offsetTop > 130;
    setMerite({ y: dessus ? el.offsetTop - 6 : el.offsetTop + el.offsetHeight + 6, dessus });
  };
  const cacherMerite = () => setMerite(null);
  // Sur écran tactile, le navigateur envoie un « mouseleave » juste après le toucher : on garde la bulle tant que la puissance a le focus
  const quitterMerite = (e: React.MouseEvent) => {
    if (!e.currentTarget.contains(document.activeElement)) setMerite(null);
  };
  // Troisième fondu au noir, quand on franchit la porte du temple : la scène se fige le temps de la phrase.
  // « noir » : 0 rien, 1 le noir monte, 2 noir complet (scène figée), 3 le noir se lève.
  const [noir, setNoir] = useState(0);
  const minuteurs = useRef<ReturnType<typeof setTimeout>[]>([]);
  const entrerTemple = () => {
    if (vite) return;
    setNoir(1);
    minuteurs.current = [
      setTimeout(() => setNoir(2), NOIR.entree),
      setTimeout(() => setNoir(3), NOIR.entree + NOIR.texte),
      setTimeout(() => setNoir(0), NOIR.entree + NOIR.texte + NOIR.sortie),
    ];
  };
  useEffect(() => {
    const t = minuteurs.current;
    return () => t.forEach(clearTimeout);
  }, []);
  // La fin de l'arrivée : quand la gravure de la stèle a fini d'apparaître (ou tout de suite si les mouvements sont réduits).
  useEffect(() => {
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setTimeout(() => setFini(true), 800);
    return () => clearTimeout(t);
  }, []);
  const passer = () => {
    if (fini) return;
    minuteurs.current.forEach(clearTimeout);
    setNoir(0);
    setVite(true);
    setFini(true);
  };

  return (
    <main className={`pt${vite ? " vite" : ""}${fini ? " fini" : ""}${noir === 2 ? " fige" : ""}`} onClick={passer}>
      {/* Le ciel au-dessus des nuages */}
      <div className="pt-ciel" aria-hidden="true">
        <div className="pt-rayons" />
      </div>
      <div className="pt-monde" aria-hidden="true">
        <div className="pt-halo" />
        {NUEES.filter((n) => n.loin).map((n, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={i} className="pt-nuee" src={n.src} alt="" style={{ left: `${n.l}vw`, top: `${n.t}vh`, width: `${n.w}vw`, animationDuration: `${n.d}s` }} />
        ))}
        <div className="pt-mer pt-mer-loin" />
        {/* Le temple posé sur les nuages */}
        <div className="pt-temple">
          <div className="pt-fronton">
            <Logo style={{ width: "4.5%", height: "70%", color: "#b08a3c" }} />
          </div>
          <div className="pt-entab" />
          <div className="pt-portique">
            <div className="pt-cella-mur">
              <div className="pt-porte" />
            </div>
            {Array.from({ length: 6 }, (_, i) => (
              <i key={i} className="pt-col" />
            ))}
          </div>
          <div className="pt-marches" />
        </div>
        {NUEES.filter((n) => !n.loin).map((n, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={i} className="pt-nuee pt-nuee-pres" src={n.src} alt="" style={{ left: `${n.l}vw`, top: `${n.t}vh`, width: `${n.w}vw`, animationDuration: `${n.d}s` }} />
        ))}
        <div className="pt-mer pt-mer-pres" />
      </div>

      {/* L'intérieur du temple : la stèle, sous la lumière de l'oculus */}
      <div className="pt-cella">
        <div className="pt-plafond" aria-hidden="true" />
        <div className="pt-mur" aria-hidden="true">
          <div className="pt-niche" />
        </div>
        <div className="pt-sol" aria-hidden="true" />
        {COLONNES.map((c, i) => (
          <i key={i} className="pt-col pt-col-in" aria-hidden="true" style={{ left: `calc(50% + ${c.x}vh)`, width: `${c.w}vh`, height: `${c.h}vh`, bottom: `${c.b}vh`, filter: `brightness(${c.l})` }} />
        ))}
        <div className="pt-faisceau" aria-hidden="true" />
        <div className="pt-brume" aria-hidden="true" />
        <section className="pt-stele" aria-label="La stèle">
          <div className="pt-gravure" onAnimationEnd={(e) => e.animationName === "pt-apparait" && setFini(true)}>
            <Logo style={{ width: 26, height: 62, color: "#9a7634" }} />
            <h1>{titre}</h1>
            <div className="pt-filet" aria-hidden="true">
              <span>◆</span>
            </div>
<ol className="pt-liste" onMouseOver={montrerMerite} onFocus={montrerMerite} onMouseLeave={quitterMerite} onBlur={cacherMerite}>
              {rangs.map((r, i) => (
                <li key={i}>
                  <span className="pt-rang">{i + 1}</span>
                  <span className={r.nom === "???" ? "pt-nom pt-inconnu" : "pt-nom"}>{r.nom}</span>
                  <span className="pt-points" aria-hidden="true" />
                  <span className="pt-puissance" tabIndex={0} aria-describedby="pt-merite">
                    {r.puissance}
                  </span>
                </li>
              ))}
            </ol>
            <p
              id="pt-merite"
              role="tooltip"
              className={`pt-merite${merite ? " ouvert" : ""}${merite?.dessus ? " dessus" : ""}`}
              style={merite ? { top: merite.y } : undefined}
            >
              {MERITE}
            </p>
          </div>
        </section>
        <div className="pt-brume pt-brume-pres" aria-hidden="true" />
      </div>

      {/* Les derniers nuages que l'on traverse en s'élevant */}
      <div className="pt-traversee" aria-hidden="true">
        {NUAGES.map((c, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={i} src={c.src} alt="" style={{ left: `${c.l}vw`, top: `${c.t}vh`, width: `${c.w}vw`, animationDelay: `${c.d}s` }} />
        ))}
      </div>
      <div className="pt-blanc" aria-hidden="true" />
      {/* Repère invisible : son animation démarre quand la caméra atteint la porte du temple */}
      <i className="pt-signal" aria-hidden="true" onAnimationStart={entrerTemple} />
      <div className={`pt-noir pt-noir-${noir}`} aria-hidden={noir === 0}>
        {noir > 0 && (
          <p className="recit" aria-label={RECIT[2]} style={{ animationDelay: `${NOIR.entree * 0.6}ms` }}>
            {ecriture(RECIT[2], NOIR.entree * 0.6).map((mot, i) => (
              <span key={i}>
                {i > 0 && " "}
                <span className="recit-mot">
                  {mot.map((l, j) => (
                    <span key={j} className="recit-lettre" style={{ animationDelay: `${l.t}ms` }}>
                      {l.c}
                    </span>
                  ))}
                </span>
              </span>
            ))}
          </p>
        )}
      </div>

      <button
        className="pt-retour"
        onClick={(e) => {
          e.stopPropagation();
          redescendre(() => (history.length > 1 ? router.back() : router.push("/encyclopedie")));
        }}
      >
        Redescendre vers le livre
      </button>
    </main>
  );
}
