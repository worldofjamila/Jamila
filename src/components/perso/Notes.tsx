"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { RichText } from "@/components/RichText";
import { de, fullName, mediaUrl } from "@/lib/media";
import { createClient } from "@/lib/supabase/client";
import { pickFile, uploadImage } from "@/lib/upload";
import type { Character, GalleryItem } from "@/lib/types";

type Props = {
  c: Character;
  playerId: string | null;
  content: string;
  gallery: GalleryItem[];
  canEdit: boolean;
  playerName: string;
  others: { id: string; name: string }[];
  setupMissing?: boolean;
};

export function Notes({ c, playerId, content, gallery: g0, canEdit, playerName, others, setupMissing }: Props) {
  const [gallery, setGallery] = useState(g0);
  const [lb, setLb] = useState<number | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const supabase = createClient();
  const name = fullName(c);

  async function upload(files: File[]) {
    setBusy(true);
    setErr("");
    for (const f of files) {
      if (!f.type.startsWith("image/")) continue;
      try {
        const { path } = await uploadImage(f, `notes/${playerId}`, 2000);
        const { data, error } = await supabase.from("gallery").insert({ player_id: playerId, character_id: c.id, path, caption: "" }).select("*").single();
        if (error) throw error;
        setGallery((g) => [...g, data as GalleryItem]);
      } catch (e) {
        setErr("Import impossible : " + (e as Error).message);
      }
    }
    setBusy(false);
  }

  useEffect(() => {
    if (lb === null) return;
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLb(null);
      if (e.key === "ArrowRight") setLb((i) => (i === null ? i : (i + 1) % gallery.length));
      if (e.key === "ArrowLeft") setLb((i) => (i === null ? i : (i - 1 + gallery.length) % gallery.length));
    };
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  }, [lb, gallery.length]);

  const cur = lb !== null ? gallery[lb] : null;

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
      <div className="card pad" style={{ display: "grid", gap: 12 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <h3>
            Galerie · {gallery.length} image{gallery.length > 1 ? "s" : ""}
          </h3>
          {canEdit && (
            <button
              className="btn"
              disabled={busy}
              onClick={async () => {
                const f = await pickFile();
                if (f) upload([f]);
              }}
            >
              <Icon id="i-plus" />
              {busy ? "Import…" : "Importer"}
            </button>
          )}
        </div>
        {err && <p className="err">{err}</p>}
        <div className="gal">
          {gallery.map((g, i) => (
            <figure key={g.id} tabIndex={0} onClick={() => setLb(i)} onKeyDown={(e) => e.key === "Enter" && setLb(i)}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={mediaUrl(g.path)} alt={g.caption} loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
              {g.caption && <figcaption>{g.caption}</figcaption>}
            </figure>
          ))}
          {canEdit && (
            <figure
              className="add"
              tabIndex={0}
              onClick={async () => {
                const f = await pickFile();
                if (f) upload([f]);
              }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                upload([...e.dataTransfer.files]);
              }}
            >
              <span>Glisser une image ici ou cliquer pour importer</span>
            </figure>
          )}
          {!canEdit && gallery.length === 0 && <p className="small muted">Aucune image.</p>}
        </div>
      </div>

      </>
      )}

      {cur && lb !== null && (
        <div className="lb" onMouseDown={(e) => e.target === e.currentTarget && setLb(null)} role="dialog" aria-modal="true" aria-label="Image">
          <div className="box">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={mediaUrl(cur.path)} alt={cur.caption} style={{ maxWidth: "100%", maxHeight: "72dvh", objectFit: "contain", borderRadius: 10, justifySelf: "center" }} />
            <div className="row">
              {canEdit ? (
                <input
                  key={cur.id}
                  className="in"
                  style={{ flex: 1, minWidth: 180 }}
                  defaultValue={cur.caption}
                  placeholder="Ajouter une légende…"
                  aria-label="Légende"
                  onBlur={async (e) => {
                    const caption = e.target.value.trim();
                    if (caption === cur.caption) return;
                    await supabase.from("gallery").update({ caption }).eq("id", cur.id);
                    setGallery((g) => g.map((x) => (x.id === cur.id ? { ...x, caption } : x)));
                  }}
                />
              ) : (
                <span>{cur.caption}</span>
              )}
              <span className="small">
                {lb + 1} / {gallery.length}
              </span>
              <div style={{ display: "flex", gap: 6 }}>
                {gallery.length > 1 && (
                  <>
                    <button className="btn sm" onClick={() => setLb((lb - 1 + gallery.length) % gallery.length)} aria-label="Précédente">
                      ‹
                    </button>
                    <button className="btn sm" onClick={() => setLb((lb + 1) % gallery.length)} aria-label="Suivante">
                      ›
                    </button>
                  </>
                )}
                {canEdit && (
                  <button
                    className="btn sm"
                    onClick={async () => {
                      if (!confirm("Supprimer cette image ?")) return;
                      await supabase.from("gallery").delete().eq("id", cur.id);
                      await supabase.storage.from("media").remove([cur.path]);
                      setGallery((g) => g.filter((x) => x.id !== cur.id));
                      setLb(null);
                    }}
                  >
                    Supprimer
                  </button>
                )}
                <button className="btn sm" onClick={() => setLb(null)}>
                  Fermer
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
