"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { CarteCachee } from "@/components/CarteCachee";
import { PARTS, type DeviseKind } from "@/lib/parts";
import type { Profile } from "@/lib/types";

export type HomeData = {
  me: Profile;
  players: { id: string; display_name: string }[];
  postits: Record<string, string>;
  mjName: string;
  devise: [string, string];
  deviseKind: DeviseKind;
};

export function HomeView({ me, players, postits, mjName, devise, deviseKind, mini = false }: HomeData & { mini?: boolean }) {
  const [target, setTarget] = useState<string>(players[0]?.id ?? "tous");
  const [texts, setTexts] = useState<Record<string, string>>(postits);
  const [hint, setHint] = useState("Clique sur le texte pour l'écrire. Seul ce joueur le verra.");
  const txtRef = useRef<HTMLDivElement>(null);
  const [carte, setCarte] = useState(false);
  const isMj = me.role === "mj";

  const shownText = isMj ? texts[target] ?? "" : (texts[me.id] || texts["tous"] || "");
  const big = PARTS.filter((p) => ["enc", "perso", "ecr"].includes(p.k) && p.roles.includes(me.role)).sort(
    (a, b) => ["enc", "perso", "ecr"].indexOf(a.k) - ["enc", "perso", "ecr"].indexOf(b.k),
  );
  const small = PARTS.filter((p) => ["apropos", "compte"].includes(p.k));

  const save = async () => {
    if (!isMj || !txtRef.current) return;
    const body = txtRef.current.innerText.trim();
    setTexts((t) => ({ ...t, [target]: body }));
    const { error } = await createClient().from("postits").upsert({ target, body, updated_at: new Date().toISOString() });
    const who = target === "tous" ? "tous les joueurs" : players.find((p) => p.id === target)?.display_name;
    setHint(error ? "Erreur : " + error.message : `Enregistré : visible par ${who}.`);
    setTimeout(() => setHint("Clique sur le texte pour l'écrire. Seul ce joueur le verra."), 2400);
  };

  return (
    <>
      <div className="ph">
        <div>
          <h2 id={mini ? undefined : "hello"}>Bonjour, {me.display_name}</h2>
          <p className={"devise" + (deviseKind ? " " + deviseKind : "")}>
            « {devise[0]} »
            {devise[1] &&
              (deviseKind === "jumeaux" && !mini ? (
                <button type="button" className="dsig dsig-btn" onClick={() => setCarte(true)}>
                  — {devise[1]}
                </button>
              ) : (
                <span className="dsig">— {devise[1]}</span>
              ))}
          </p>
          {carte && <CarteCachee n={1} onClose={() => setCarte(false)} />}
        </div>
        {me.role !== "invite" && (isMj || shownText) && (
          <div className="postit pi">
            {isMj && (
              <div className="pi-for">
                <span>Post-it pour</span>
                <select aria-label="Joueur destinataire" value={target} onChange={(e) => setTarget(e.target.value)}>
                  {players.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.display_name}
                    </option>
                  ))}
                  <option value="tous">Tous les joueurs</option>
                </select>
              </div>
            )}
            <div
              key={target}
              ref={txtRef}
              className={"pi-txt" + (isMj ? " pi-ed" : "")}
              contentEditable={isMj && !mini ? "plaintext-only" : false}
              suppressContentEditableWarning
              onBlur={save}
            >
              {shownText || (isMj ? "" : "")}
            </div>
            <div className="pi-sig">— {mjName}, MJ</div>
            {isMj && <div className="pi-hint">{hint}</div>}
          </div>
        )}
      </div>
      <div className="parts">
        <div className="prow big">
          {big.map((p) => (
            <Link key={p.k} href={p.href} className="card part pbig" aria-label={`${p.n} : ${p.d}`} tabIndex={mini ? -1 : 0}>
              <div className="bigi">
                <svg>
                  <use href={`#${p.i}`} />
                </svg>
              </div>
              <svg className="pname" viewBox="0 0 220 52" aria-hidden="true">
                <text x="110" y="38" textAnchor="middle">
                  {p.n}
                </text>
              </svg>
              <h3 className="sr">{p.n}</h3>
              <p className="pphrase">{p.d}</p>
            </Link>
          ))}
        </div>
        <div className="prow small">
          {small.map((p) => (
            <Link key={p.k} href={p.href} className="card part psm" aria-label={`${p.n} : ${p.d}`} tabIndex={mini ? -1 : 0}>
              <div className="bigi">
                <svg>
                  <use href={`#${p.i}`} />
                </svg>
              </div>
              <h3>{p.n}</h3>
            </Link>
          ))}
        </div>
      </div>
      {mini && (
        <div className="mini-fill" aria-hidden="true">
          <MiniToc parts={[...big, ...small]} />
        </div>
      )}
    </>
  );
}

/* ---------- Table des matières décorée (visible seulement pendant l'ouverture du livre) ---------- */
const NOTES: Record<string, string> = {
  enc: "voir la carte des Cinq Nations !",
  perso: "ne pas oublier ses points de vie…",
  ecr: "secret ! réservé au MJ",
  apropos: "qui a écrit tout ça ?",
  compte: "mot de passe = ne pas l'écrire ici",
};
const ROMAN = ["I", "II", "III", "IV", "V", "VI"];

function MiniToc({ parts }: { parts: { k: string; n: string; i: string; d: string }[] }) {
  return (
    <div className="mtoc">
      {/* tache d'encre et auréole de tasse */}
      <svg className="mt-stain" viewBox="0 0 200 200">
        <path d="M100 18c30 4 62 22 70 52 9 33-8 70-40 86-30 15-73 10-95-16C14 115 18 72 40 46c15-18 37-30 60-28z" />
      </svg>
      <svg className="mt-ring" viewBox="0 0 200 200">
        <circle cx="100" cy="100" r="78" />
        <circle cx="100" cy="100" r="70" />
      </svg>
      <svg className="mt-blot" viewBox="0 0 120 120">
        <path d="M60 22c14 0 30 10 32 26 3 18-8 22-6 34s-14 18-28 16-30-8-30-24 6-16 4-28 14-24 28-24z" />
        <circle cx="104" cy="30" r="5" />
        <circle cx="18" cy="96" r="4" />
        <circle cx="96" cy="100" r="3" />
        <circle cx="28" cy="20" r="2.5" />
      </svg>

      <div className="mt-head">
        <svg className="mt-flour" viewBox="0 0 300 40">
          <path d="M5 20c40-18 70 18 110 0s50-14 35 0-10 14 10 8c30-10 40-24 70-10s45 14 65 2" />
          <path d="M150 20m-6 0a6 6 0 1 0 12 0a6 6 0 1 0-12 0" />
        </svg>
        <h4>Table des matières</h4>
        <svg className="mt-flour r" viewBox="0 0 300 40">
          <path d="M5 20c40-18 70 18 110 0s50-14 35 0-10 14 10 8c30-10 40-24 70-10s45 14 65 2" />
        </svg>
      </div>

      <ol>
        {parts.map((p, i) => (
          <li key={p.k}>
            <span className="mt-ic">
              <svg>
                <use href={`#${p.i}`} />
              </svg>
            </span>
            <span className="mt-n">
              <span>{p.n}</span>
              <em>{p.d}</em>
            </span>
            <i />
            <b>{ROMAN[i]}</b>
            <span className={`mt-note n${i % 3}`}>{NOTES[p.k]}</span>
            {i === 0 && (
              <svg className="mt-arrow" viewBox="0 0 120 60">
                <path d="M115 8C80 6 40 14 18 44" />
                <path d="M30 46l-14 0 4-14" />
              </svg>
            )}
          </li>
        ))}
      </ol>

      {/* gribouillis dans les marges */}
      <svg className="mt-doodle compass" viewBox="0 0 100 100">
        <circle cx="50" cy="50" r="30" />
        <circle cx="50" cy="50" r="24" strokeDasharray="2 5" />
        <path d="M50 8l7 42-7 42-7-42zM8 50l42-7 42 7-42 7z" />
        <path d="M50 8l7 42-7 0z" className="fill" />
        <text x="50" y="6" textAnchor="middle">N</text>
      </svg>
      <svg className="mt-doodle dragon" viewBox="0 0 220 110">
        <path d="M10 80c20-30 40-6 60-24s14-40 40-40c18 0 24 14 18 22-5 7-16 2-12-6" />
        <path d="M70 56c10 16 34 22 54 10s28-36 54-30c16 4 26 20 14 30" />
        <path d="M110 16l-6-12 14 8M126 18l2-14 8 14" />
        <path d="M60 50l-8-20 18 10 6-22 10 24" />
        <circle cx="122" cy="22" r="1.8" className="fill" />
        <path d="M192 66c8 4 14 2 18-6l-10 2 6-10-10 6" />
      </svg>
      <svg className="mt-doodle sword" viewBox="0 0 60 200">
        <path d="M30 8l6 120h-12z" />
        <path d="M10 130h40M30 130v30" />
        <circle cx="30" cy="168" r="6" />
        <path d="M30 20v100" strokeDasharray="3 6" />
      </svg>
      <svg className="mt-doodle stars" viewBox="0 0 120 60">
        <path d="M20 30l3-9 3 9-9-3h12zM70 16l2-6 2 6-6-2h8zM100 42l2-7 2 7-7-2h10z" />
        <path d="M30 50c20 6 40-10 60-2" strokeDasharray="1 5" />
      </svg>
      <span className="mt-scrib a">Session 1 — le port de Kauh</span>
      <span className="mt-scrib b">
        ne PAS ouvrir la porte <s>rouge</s> noire
      </span>
      <span className="mt-scrib c">? ? ?</span>

      <div className="mt-foot">
        <span className="mt-sign">Fait à Jamila, en l&apos;an de grâce</span>
        <span className="mt-seal">
          <svg viewBox="0 0 60 142">
            <use href="#logo" />
          </svg>
        </span>
      </div>
    </div>
  );
}
