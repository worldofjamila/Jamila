"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { PARTS } from "@/lib/parts";
import type { Profile } from "@/lib/types";

export type HomeData = {
  me: Profile;
  players: { id: string; display_name: string }[];
  postits: Record<string, string>;
  mjName: string;
  devise: [string, string];
  deviseKind: "" | "rare" | "secret";
};

export function HomeView({ me, players, postits, mjName, devise, deviseKind, mini = false }: HomeData & { mini?: boolean }) {
  const [target, setTarget] = useState<string>(players[0]?.id ?? "tous");
  const [texts, setTexts] = useState<Record<string, string>>(postits);
  const [hint, setHint] = useState("Clique sur le texte pour l'écrire. Seul ce joueur le verra.");
  const txtRef = useRef<HTMLDivElement>(null);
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
            « {devise[0]} »{devise[1] && <span className="dsig">— {devise[1]}</span>}
          </p>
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
          <span className="mf-orn">✦ ❦ ✦</span>
          <h4>Table des matières</h4>
          <ol>
            {[...big, ...small].map((p, i) => (
              <li key={p.k}>
                <span>{p.n}</span>
                <i />
                <b>{["I", "II", "III", "IV", "V"][i]}</b>
              </li>
            ))}
          </ol>
          <span className="mf-orn">❦</span>
        </div>
      )}
    </>
  );
}
