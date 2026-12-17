"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { portraitSvg } from "@/components/Art";
import { CarteCachee } from "@/components/CarteCachee";
import { Icon } from "@/components/icons";
import { Modal } from "@/components/Modal";
import { fullName, mediaUrl } from "@/lib/media";
import { createClient } from "@/lib/supabase/client";
import type { Character } from "@/lib/types";

type Props = {
  chars: Character[];
  names: Record<string, string>;
  players: { id: string; display_name: string }[];
  stories: { id: string; title: string }[];
  isMj: boolean;
  meId: string;
};

export function CharacterList({ chars, names, players, stories, isMj, meId }: Props) {
  const [filter, setFilter] = useState<string>("");
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const storyNames = [...new Set(chars.map((c) => c.story_name).filter(Boolean))];
  const shown = filter ? chars.filter((c) => c.story_name === filter) : chars;

  async function create(fd: FormData) {
    setBusy(true);
    setErr("");
    const story = stories.find((s) => s.id === fd.get("story"));
    const { data, error } = await createClient()
      .from("characters")
      .insert({
        firstname: String(fd.get("firstname") ?? "").trim(),
        lastname: String(fd.get("lastname") ?? "").trim(),
        title: String(fd.get("title") ?? "").trim(),
        player_id: (fd.get("player") as string) || null,
        story_id: story?.id ?? null,
        story_name: story?.title ?? "",
      })
      .select("id")
      .single();
    setBusy(false);
    if (error) return setErr(error.message);
    router.push(`/personnages/${data.id}`);
    router.refresh();
  }

  const [plume, setPlume] = useState(false);
  return (
    <>
      <div className="crumb">
        <b>Personnages</b>
      </div>
      <div className="ph">
        <div>
          <h2>Personnages</h2>
          <p>Chaque personnage est rattaché à une histoire et à un joueur ; un joueur peut en avoir plusieurs.</p>
        </div>
        <div className="acts">
          {storyNames.length > 0 && (
            <div className="chips">
              <button className={"chip" + (filter ? "" : " on")} onClick={() => setFilter("")}>
                Toutes les histoires
              </button>
              {storyNames.map((s) => (
                <button key={s} className={"chip" + (filter === s ? " on" : "")} onClick={() => setFilter(s)}>
                  {s}
                </button>
              ))}
            </div>
          )}
          {isMj && (
            <button className="btn p" onClick={() => setOpen(true)}>
              <Icon id="i-plus" />
              Personnage
            </button>
          )}
        </div>
      </div>
      <div className="pc-wrap">
      {/* Jeu de piste : une plume dans la marge gauche, à moitié cachée derrière les portraits, ouvre une carte cachée. */}
      <button type="button" className="pc-plume" aria-label="Une plume" onClick={() => setPlume(true)}>
        <svg viewBox="-12 -28 24 58" width="22" height="52" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M0 26 L0 -22 M0 -22 C9 -14 10 2 0 14 C-9 2 -8 -14 0 -22 M0 -10 L6 -15 M0 -3 L7 -8 M0 4 L6 0 M0 -10 L-6 -15 M0 -3 L-7 -8 M0 4 L-6 0" />
        </svg>
      </button>
      {plume && <CarteCachee n={5} onClose={() => setPlume(false)} />}
      {shown.length === 0 ? (
        <p className="empty-state">{isMj ? "Aucun personnage pour l'instant. Créez-en un avec le bouton « Personnage »." : "Aucun personnage pour l'instant."}</p>
      ) : (
        <div className="pcards">
          {shown.map((c) => (
            <Link key={c.id} href={`/personnages/${c.id}`} className={"card pc" + (c.dead ? " dead" : "")}>
              <div className="port">
                {c.portrait ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={mediaUrl(c.portrait)} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
                ) : (
                  <div style={{ height: "100%" }} dangerouslySetInnerHTML={{ __html: portraitSvg(c.id) }} />
                )}
              </div>
              <div className="pad">
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center" }}>
                  <h3>{fullName(c)}</h3>
                  <span style={{ display: "flex", gap: 6 }}>
                    {c.dead && <span className="badge k">✝ Mort</span>}
                    {c.player_id === meId && <span className="badge">Le vôtre</span>}
                  </span>
                </div>
                <span className="small muted">
                  {[c.title, c.player_id && names[c.player_id] ? `joué par ${names[c.player_id]}` : "sans joueur"].filter(Boolean).join(" · ")}
                </span>
                {c.story_name && <span className="small muted">{c.story_name}</span>}
              </div>
            </Link>
          ))}
        </div>
      )}
      </div>
      {open && (
        <Modal title="Nouveau personnage" onClose={() => setOpen(false)}>
          <form action={create} style={{ display: "grid", gap: 12 }}>
            <div className="g2">
              <label className="field">
                Prénom
                <input name="firstname" required autoFocus />
              </label>
              <label className="field">
                Nom
                <input name="lastname" />
              </label>
            </div>
            <label className="field">
              Titre ou classe
              <input name="title" placeholder="ex. Chevalier déchu" />
            </label>
            <label className="field">
              Joueur
              <select name="player" className="in" defaultValue="">
                <option value="">Aucun pour l&apos;instant</option>
                {players.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.display_name}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              Histoire
              <select name="story" className="in" defaultValue="">
                <option value="">Aucune</option>
                {stories.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
              </select>
            </label>
            {err && <p className="err">{err}</p>}
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
              <button type="button" className="btn g" onClick={() => setOpen(false)}>
                Annuler
              </button>
              <button className="btn p" disabled={busy}>
                Créer
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
