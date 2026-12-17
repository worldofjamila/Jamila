"use client";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { murmurer, type Lettre } from "./actions";

type Phase = "" | "closing" | "closing closed" | "closing closed gone" | "lettre";
const MUET = ["Le livre reste muet.", "Les pages ne frémissent pas.", "Ce mot-là n’ouvre rien ici."];

export function Porte79({ sceaux }: { sceaux: ReactNode }) {
  const [phase, setPhase] = useState<Phase>("");
  const [msg, setMsg] = useState("");
  const [shake, setShake] = useState(false);
  const [lettre, setLettre] = useState<Lettre | null>(null);
  const essais = useRef(0);
  const occupe = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (fn: () => void, ms: number) => timers.current.push(setTimeout(fn, ms));

  async function onKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key !== "Enter" || phase || occupe.current) return;
    e.preventDefault();
    const input = e.currentTarget;
    const v = input.value;
    if (!v.trim()) return;
    occupe.current = true;
    const r = await murmurer(v).catch(() => ({ ok: false as const }));
    occupe.current = false;
    if (r.ok) {
      input.blur();
      setMsg("");
      setLettre(r.lettre);
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setPhase("lettre");
      setPhase("closing");
      later(() => setPhase("closing closed"), 1600);
      later(() => setPhase("closing closed gone"), 2700);
      later(() => setPhase("lettre"), 3600);
    } else {
      essais.current += 1;
      input.value = "";
      setMsg(MUET[(essais.current - 1) % MUET.length]);
      setShake(true);
      later(() => setShake(false), 460);
    }
  }

  return (
    <main className={`p79 ${phase}`}>
      {phase !== "lettre" ? (
        <div className="p79-scene">
          <div className="p79-book">
            <div className="p79-board p79-gauche">
              <div className="p79-page">
                <h1 className="p79-titre">Le secret de Minio</h1>
                <div className="p79-flex" />
                {sceaux}
                <div className="p79-flex" />
                <p className="p79-fleuron" aria-hidden="true">❦</p>
              </div>
            </div>
            <div className="p79-leaf">
              <div className="p79-face p79-board p79-droite">
                <div className="p79-page">
                  <div className="p79-flex" />
                  <label htmlFor="p79-mot" className="p79-label">Murmure le mot au livre</label>
                  <input
                    id="p79-mot"
                    className={`p79-input${shake ? " p79-shake" : ""}`}
                    type="text"
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    aria-describedby="p79-msg"
                    onKeyDown={onKey}
                  />
                  <p id="p79-msg" role="status" className="p79-msg">{msg}</p>
                  <p className="p79-aide">Le livre n’écoute qu’une fois que tu as fini de parler.</p>
                </div>
              </div>
              <div className="p79-face p79-board p79-dos" aria-hidden="true">
                <svg width="70" height="110" viewBox="0 0 70 110" fill="none" stroke="#d9b56a" strokeWidth="3">
                  <path d="M35 4v102M20 18h30M26 10h18" />
                  <circle cx="35" cy="62" r="13" />
                  <path d="M22 62h26M35 49v26" />
                </svg>
                <p className="p79-dos-titre">JAMILA</p>
                <p className="p79-dos-sous">LXXIX</p>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="p79-scene">
          <div className="p79-lettre">
            <p className="p79-lettre-tete">AUX PORTEURS DU MOT</p>
            <p className="p79-lettre-texte">{lettre?.lignes}</p>
            <p className="p79-signature">— A.</p>
            {lettre?.indice && <p className="p79-indice">Gravé autour du sceau&nbsp;: «&nbsp;{lettre.indice}&nbsp;»</p>}
            <div className="p79-cachet" aria-hidden="true">
              <svg width="34" height="54" viewBox="0 0 70 110" fill="none" stroke="#f1c7a0" strokeWidth="5">
                <path d="M35 4v102M20 18h30" />
                <circle cx="35" cy="62" r="13" />
              </svg>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
