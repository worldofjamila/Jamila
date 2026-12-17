"use client";
import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { RichText } from "@/components/RichText";
import { createClient } from "@/lib/supabase/client";

export type AboutBody = { intro?: string; contact?: string; licence?: string; ia?: string };

const BLOCKS: { k: "contact" | "licence" | "ia"; t: string; i: string }[] = [
  { k: "contact", t: "Contact", i: "i-mail" },
  { k: "licence", t: "Licence et copyright", i: "i-law" },
  { k: "ia", t: "Utilisation de l'IA", i: "i-ai" },
];

export function About({ body: b0, isMj }: { body: AboutBody; isMj: boolean }) {
  const [body, setBody] = useState(b0);
  const [ed, setEd] = useState(false);
  const [saved, setSaved] = useState(true);
  const [zoom, setZoom] = useState(false);

  useEffect(() => {
    if (!zoom) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && setZoom(false);
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  }, [zoom]);

  async function save(patch: Partial<AboutBody>) {
    const next = { ...body, ...patch };
    setBody(next);
    setSaved(false);
    const { error } = await createClient().from("site_content").upsert({ key: "apropos", body: next });
    if (error) throw error;
    setSaved(true);
  }

  return (
    <>
      <div className="crumb">
        <b>À propos</b>
      </div>
      <div className="ph">
        <div>
          <h2>À propos de Jamila</h2>
          {ed ? (
            <input className="sub-in" defaultValue={body.intro ?? ""} aria-label="Sous-titre" onBlur={(e) => save({ intro: e.target.value })} />
          ) : (
            <p>{body.intro}</p>
          )}
        </div>
        {isMj && (
          <button className={"btn" + (ed ? " k" : "")} onClick={() => setEd(!ed)}>
            <Icon id="i-edit" />
            {ed ? "Terminer" : "Modifier"}
          </button>
        )}
      </div>
      <div className="g3 about-g">
        {BLOCKS.map((x) => (
          <div key={x.k + ed} className={`card pad about-pi ${x.k}`} style={{ display: "grid", gap: 10, alignContent: "start" }}>
            <div className="bigi">
              <svg>
                <use href={`#${x.i}`} />
              </svg>
            </div>
            <h3>{x.t}</h3>
            <RichText value={body[x.k] ?? ""} editable={ed} className="small about-txt" onSave={(html) => save({ [x.k]: html })} />
          </div>
        ))}
        {/* Un vieux papier glissé sous le dernier post-it : seul un coin dépasse. */}
        <button type="button" className="fragm" aria-label="Un vieux papier" onClick={() => setZoom(true)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/tex/fragment.png" alt="" draggable={false} />
        </button>
      </div>
      {zoom && (
        <div className="fragm-lb" role="dialog" aria-modal="true" aria-label="Vieux papier" onClick={() => setZoom(false)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/tex/fragment.png" alt="Grille de lettres en cinq lignes et six colonnes" />
        </div>
      )}
      {ed && <p className="small muted">{saved ? "Les modifications sont enregistrées automatiquement." : "Enregistrement…"}</p>}
    </>
  );
}
