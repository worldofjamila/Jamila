"use client";
/* Galerie d'images (notes d'un joueur, galerie d'une histoire) : vignettes, import, et une image en grand avec sa légende. */
import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { mediaUrl } from "@/lib/media";
import { pickFiles } from "@/lib/upload";

type Item = { id: string; path: string; caption: string };

type Props<T extends Item> = {
  items: T[];
  canEdit: boolean;
  captionHint?: string;
  removeHint?: string;
  /** Ces trois fonctions lèvent une erreur en cas d'échec : la galerie l'affiche. */
  onAdd: (f: File) => Promise<void>;
  onCaption: (id: string, caption: string) => Promise<void>;
  onRemove: (img: T) => Promise<void>;
};

export function ImageGallery<T extends Item>({ items, canEdit, captionHint = "Ajouter une légende…", removeHint = "", onAdd, onCaption, onRemove }: Props<T>) {
  const [lb, setLb] = useState<number | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const n = items.length;

  async function upload(files: File[]) {
    setBusy(true);
    setErr("");
    for (const f of files) {
      if (!f.type.startsWith("image/")) continue;
      try {
        await onAdd(f);
      } catch (e) {
        setErr("Import impossible : " + (e as Error).message);
      }
    }
    setBusy(false);
  }
  const pick = async () => upload(await pickFiles());

  useEffect(() => {
    if (lb === null) return;
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") return setLb(null);
      if (e.target instanceof HTMLInputElement) return;
      if (e.key === "ArrowRight") setLb((i) => (i === null ? i : (i + 1) % n));
      if (e.key === "ArrowLeft") setLb((i) => (i === null ? i : (i - 1 + n) % n));
    };
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  }, [lb, n]);

  const cur = lb !== null ? items[lb] : undefined;

  return (
    <div className="card pad" style={{ display: "grid", gap: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <h3>
          Galerie · {n} image{n > 1 ? "s" : ""}
        </h3>
        {canEdit && (
          <button className="btn" disabled={busy} onClick={pick}>
            <Icon id="i-plus" />
            {busy ? "Import…" : "Importer"}
          </button>
        )}
      </div>
      {err && <p className="err">{err}</p>}
      <div className="gal">
        {items.map((g, i) => (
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
            onClick={pick}
            onKeyDown={(e) => e.key === "Enter" && pick()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              upload([...e.dataTransfer.files]);
            }}
          >
            <span>Glisser des images ici ou cliquer pour importer</span>
          </figure>
        )}
        {!canEdit && n === 0 && <p className="small muted">Aucune image.</p>}
      </div>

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
                  placeholder={captionHint}
                  aria-label="Légende"
                  onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                  onBlur={(e) => {
                    const caption = e.target.value.trim();
                    if (caption !== cur.caption) onCaption(cur.id, caption).catch((x: Error) => setErr("Légende non enregistrée : " + x.message));
                  }}
                />
              ) : (
                <span>{cur.caption}</span>
              )}
              <span className="small">
                {lb + 1} / {n}
              </span>
              <div style={{ display: "flex", gap: 6 }}>
                {n > 1 && (
                  <>
                    <button className="btn sm" onClick={() => setLb((lb - 1 + n) % n)} aria-label="Précédente">
                      ‹
                    </button>
                    <button className="btn sm" onClick={() => setLb((lb + 1) % n)} aria-label="Suivante">
                      ›
                    </button>
                  </>
                )}
                {canEdit && (
                  <button
                    className="btn sm"
                    onClick={() => {
                      if (!confirm("Supprimer cette image ?" + (removeHint && " " + removeHint))) return;
                      setLb(null);
                      onRemove(cur).catch((x: Error) => setErr("Suppression impossible : " + x.message));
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
    </div>
  );
}
