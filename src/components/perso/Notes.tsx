"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { ImageGallery } from "@/components/ImageGallery";
import { RichText } from "@/components/RichText";
import { de, fullName } from "@/lib/media";
import { createClient } from "@/lib/supabase/client";
import { uploadImage } from "@/lib/upload";
import type { Character, GalleryItem, NotePage } from "@/lib/types";

type Props = {
  c: Character;
  playerId: string | null;
  content: string;
  /** Pages du carnet ; null si le script SQL « carnet en pages » n'a pas encore été lancé. */
  pages: NotePage[] | null;
  gallery: GalleryItem[];
  canEdit: boolean;
  playerName: string;
  others: { id: string; name: string }[];
  setupMissing?: boolean;
};

export function Notes({ c, playerId, content, pages, gallery: g0, canEdit, playerName, others, setupMissing }: Props) {
  const [gallery, setGallery] = useState(g0);
  const supabase = createClient();
  const name = fullName(c);

  return (
    <>
      <div className="crumb">
        Personnages{c.story_name ? ` / ${c.story_name}` : ""} / {name} / <b>Notes</b>
      </div>
      <div className="ph">
        <div>
          <h2>{canEdit ? "Mes notes" : playerName ? `Notes ${de(playerName)}` : "Notes"}</h2>
          <p className="lock">
            <Icon id="i-lock" />
            <span>
              {!playerId
                ? "Ce personnage n'a pas de joueur : les notes appartiennent au joueur."
                : canEdit
                  ? "Privé : visible par vous et le maître du jeu. Ce carnet est le même pour tous vos personnages."
                  : `Privé : écrit par ${playerName || "le joueur"}, visible par le joueur et le maître du jeu.`}
            </span>
          </p>
          {others.length > 0 && (
            <p className="small muted">
              Carnet partagé avec{" "}
              {others.map((o, i) => (
                <span key={o.id}>
                  {i > 0 && (i === others.length - 1 ? " et " : ", ")}
                  <Link href={`/personnages/${o.id}`}>{o.name}</Link>
                </span>
              ))}
              .
            </p>
          )}
        </div>
        <div className="acts">
          <div className="tabs">
            <Link href={`/personnages/${c.id}`}>Fiche</Link>
            <a className="on">Notes</a>
            <Link href={`/personnages/${c.id}/inventaire`}>Inventaire</Link>
          </div>
        </div>
      </div>
      {setupMissing && <p className="err">Les notes par joueur ne sont pas encore installées : lancez le script SQL « personnages et joueurs » dans Supabase.</p>}
      {!playerId ? (
        <p className="empty-state">Affiliez d&apos;abord un joueur à {name} (Gestion des comptes ou « Modifier la fiche ») pour voir ses notes.</p>
      ) : (
      <>
      {pages === null ? (
        <>
          {canEdit && <p className="small muted">Pour avoir un carnet en plusieurs pages (Quêtes, Personnages, pages libres), lancez le script SQL « carnet en pages » dans Supabase.</p>}
          <div className="card">
            <RichText
              value={content}
              editable={canEdit}
              movable
              folder={`notes/${playerId}`}
              placeholder="Écrivez vos notes de séance ici…"
              onSave={async (html) => {
                const { error } = await supabase.from("player_notes").upsert({ player_id: playerId, content: html, updated_at: new Date().toISOString() });
                if (error) throw error;
              }}
            />
            {!canEdit && !content && <p className="empty-state">Le joueur n&apos;a encore rien écrit.</p>}
          </div>
        </>
      ) : (
        <Carnet playerId={playerId} initial={pages.length ? pages : defaultPages(content)} canEdit={canEdit} />
      )}
      <ImageGallery
        items={gallery}
        canEdit={canEdit}
        onAdd={async (f) => {
          const { path } = await uploadImage(f, `notes/${playerId}`, 2000);
          const { data, error } = await supabase.from("gallery").insert({ player_id: playerId, character_id: c.id, path, caption: "" }).select("*").single();
          if (error) throw error;
          setGallery((g) => [...g, data as GalleryItem]);
        }}
        onCaption={async (id, caption) => {
          const { error } = await supabase.from("gallery").update({ caption }).eq("id", id);
          if (error) throw error;
          setGallery((g) => g.map((x) => (x.id === id ? { ...x, caption } : x)));
        }}
        onRemove={async (img) => {
          const { error } = await supabase.from("gallery").delete().eq("id", img.id);
          if (error) throw error;
          // Une image envoyée par le maître du jeu reste dans la galerie de son histoire : seul un fichier du joueur est effacé.
          if (img.path.startsWith("notes/")) await supabase.storage.from("media").remove([img.path]);
          setGallery((g) => g.filter((x) => x.id !== img.id));
        }}
      />
      </>
      )}
    </>
  );
}

const newId = () => Math.random().toString(36).slice(2, 10);

const PLACEHOLDERS: Record<string, string> = {
  Quêtes: "Quêtes en cours, objectifs, indices, récompenses promises…",
  Personnages: "Personnages rencontrés : nom, lieu, ce qu'ils savent, ce qu'ils veulent…",
};

/** Carnet de départ : Quêtes, Personnages, puis 5 pages libres. Les anciennes notes vont dans la première page libre. */
function defaultPages(content: string): NotePage[] {
  const old = content.replace(/<[^>]+>/g, "").trim() || /<img/i.test(content) ? content : "";
  return [
    { id: newId(), t: "Quêtes", c: "" },
    { id: newId(), t: "Personnages", c: "" },
    ...[1, 2, 3, 4, 5].map((i) => ({ id: newId(), t: i === 1 && old ? "Notes" : `Libre ${i}`, c: i === 1 ? old : "" })),
  ];
}

/** Carnet en plusieurs pages : un onglet par page, chaque page a son propre texte. */
function Carnet({ playerId, initial, canEdit }: { playerId: string; initial: NotePage[]; canEdit: boolean }) {
  const [pages, setPages] = useState(initial);
  const [cur, setCur] = useState(initial[0]?.id ?? "");
  const [renaming, setRenaming] = useState(false);
  const [err, setErr] = useState("");
  const latest = useRef(initial);
  const supabase = createClient();
  const page = pages.find((x) => x.id === cur) ?? pages[0];
  const idx = pages.indexOf(page);

  async function persist(next: NotePage[]) {
    latest.current = next;
    setPages(next);
    const { error } = await supabase.from("player_notes").upsert({ player_id: playerId, pages: next, updated_at: new Date().toISOString() });
    setErr(error ? "Non enregistré : " + error.message : "");
    if (error) throw error;
  }
  const change = (id: string, patch: Partial<NotePage>) => persist(latest.current.map((x) => (x.id === id ? { ...x, ...patch } : x)));

  function rename(t: string) {
    setRenaming(false);
    const v = t.trim().slice(0, 40);
    if (v && v !== page.t) change(page.id, { t: v }).catch(() => {});
  }
  function move(dir: -1 | 1) {
    const j = idx + dir;
    if (j < 0 || j >= pages.length) return;
    const next = [...latest.current];
    [next[idx], next[j]] = [next[j], next[idx]];
    persist(next).catch(() => {});
  }
  function add() {
    const p = { id: newId(), t: `Libre ${pages.length - 1}`, c: "" };
    persist([...latest.current, p]).catch(() => {});
    setCur(p.id);
    setRenaming(true);
  }
  function remove() {
    if (pages.length <= 1) return;
    const filled = page.c.replace(/<[^>]+>/g, "").trim() || /<img/i.test(page.c);
    if (filled && !confirm(`Supprimer la page « ${page.t} » et tout son contenu ? Cette action est irréversible.`)) return;
    setRenaming(false);
    setCur(pages[idx === 0 ? 1 : idx - 1].id);
    persist(latest.current.filter((x) => x.id !== page.id)).catch(() => {});
  }

  if (!page) return null;
  const empty = !page.c.replace(/<[^>]+>/g, "").trim() && !/<img/i.test(page.c);

  return (
    <div className="card carnet">
      <div className="ctabs" role="tablist" aria-label="Pages du carnet">
        {pages.map((x) => (
          <button key={x.id} type="button" role="tab" aria-selected={x.id === page.id} className={x.id === page.id ? "on" : ""} onClick={() => (setCur(x.id), setRenaming(false))}>
            {x.t || "Sans titre"}
          </button>
        ))}
        {canEdit && pages.length < 15 && (
          <button type="button" className="ctab-add" title="Ajouter une page" aria-label="Ajouter une page" onClick={add}>
            +
          </button>
        )}
      </div>
      {canEdit && (
        <div className="cpage-bar">
          {renaming ? (
            <input
              className="in"
              autoFocus
              onFocus={(e) => e.target.select()}
              defaultValue={page.t}
              maxLength={40}
              aria-label="Nom de la page"
              onBlur={(e) => rename(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") rename(e.currentTarget.value);
                if (e.key === "Escape") setRenaming(false);
              }}
            />
          ) : (
            <button type="button" className="btn g sm" onClick={() => setRenaming(true)}>
              Renommer
            </button>
          )}
          <button type="button" className="btn g sm" title="Déplacer la page vers la gauche" aria-label="Déplacer la page vers la gauche" disabled={idx === 0} onClick={() => move(-1)}>
            ←
          </button>
          <button type="button" className="btn g sm" title="Déplacer la page vers la droite" aria-label="Déplacer la page vers la droite" disabled={idx === pages.length - 1} onClick={() => move(1)}>
            →
          </button>
          {pages.length > 1 && (
            <button type="button" className="btn g sm del" onClick={remove}>
              Supprimer la page
            </button>
          )}
          {err && <span className="err small">{err}</span>}
        </div>
      )}
      <RichText
        key={page.id}
        value={page.c}
        editable={canEdit}
        movable
        folder={`notes/${playerId}`}
        placeholder={PLACEHOLDERS[page.t] ?? "Écrivez vos notes ici…"}
        onSave={(html) => change(page.id, { c: html })}
      />
      {!canEdit && empty && <p className="empty-state">Rien d&apos;écrit sur cette page.</p>}
    </div>
  );
}
