"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Art } from "@/components/Art";
import { Icon } from "@/components/icons";
import { RichText } from "@/components/RichText";
import { createClient } from "@/lib/supabase/client";
import { mediaUrl } from "@/lib/media";
import { pickFile, uploadImage } from "@/lib/upload";
import type { EncPage } from "@/lib/types";

export function EncPageView({ page, canEdit, startEditing }: { page: EncPage; canEdit: boolean; startEditing?: boolean }) {
  const router = useRouter();
  const [p, setP] = useState(page);
  const [edit, setEdit] = useState(!!startEditing && canEdit);
  const [msg, setMsg] = useState("");
  const supabase = createClient();
  const headings = Array.from(p.content.matchAll(/<h[34][^>]*>(.*?)<\/h[34]>/g)).map((m) => m[1].replace(/<[^>]+>/g, ""));

  async function patch(v: Partial<EncPage>) {
    const next = { ...p, ...v, updated_at: new Date().toISOString() };
    setP(next);
    const { error } = await supabase.from("enc_pages").update({ ...v, updated_at: next.updated_at }).eq("id", p.id);
    if (error) throw new Error(error.message);
  }
  async function remove() {
    if (!confirm(`Supprimer la page « ${p.title} » ?`)) return;
    await supabase.from("enc_pages").delete().eq("id", p.id);
    router.push("/encyclopedie/carte");
    router.refresh();
  }

  return (
    <>
      <div className="crumb">
        Encyclopédie / Pages / <b>{p.title}</b>
      </div>
      <div className="ph">
        <div>
          {edit ? (
            <input className="title-in" defaultValue={p.title} aria-label="Titre" onBlur={(e) => e.target.value.trim() && e.target.value !== p.title && patch({ title: e.target.value.trim() }).then(() => router.refresh())} />
          ) : (
            <h2>{p.title}</h2>
          )}
          {edit ? (
            <input className="sub-in" defaultValue={p.summary} placeholder="Sous-titre (facultatif)" aria-label="Sous-titre" onBlur={(e) => e.target.value !== p.summary && patch({ summary: e.target.value })} />
          ) : (
            <p>{p.summary || `Mis à jour le ${new Date(p.updated_at).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}`}</p>
          )}
        </div>
        {canEdit && (
          <div className="acts">
            {edit && (
              <button className="btn g" style={{ color: "#8a1f1f" }} onClick={remove}>
                Supprimer
              </button>
            )}
            <button className={"btn" + (edit ? " p" : "")} onClick={() => (setEdit(!edit), router.refresh())}>
              <Icon id="i-edit" />
              {edit ? "Terminer" : "Modifier la page"}
            </button>
          </div>
        )}
      </div>
      {(p.hero || edit) && (
        <div className="hero art hero-img">
          {p.hero ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={mediaUrl(p.hero)} alt="" />
          ) : (
            <Art seed={p.id} className="art" style={{ height: "100%" }} />
          )}
          {edit && (
            <div className="hero-tools">
              <button
                className="btn sm"
                onClick={async () => {
                  const f = await pickFile();
                  if (!f) return;
                  try {
                    const { path } = await uploadImage(f, "public/encyclopedie");
                    await patch({ hero: path });
                  } catch (e) {
                    setMsg((e as Error).message);
                  }
                }}
              >
                <Icon id="i-img" />
                {p.hero ? "Changer l'image d'en-tête" : "Ajouter une image d'en-tête"}
              </button>
              {p.hero && (
                <button className="btn sm" onClick={() => patch({ hero: "" })}>
                  Retirer
                </button>
              )}
            </div>
          )}
        </div>
      )}
      {msg && <p className="err">{msg}</p>}
      <div className="arti">
        <article className={edit ? "card prose-edit" : "prose-wrap"}>
          <RichText
            key={edit ? "e" : "v"}
            value={p.content}
            editable={edit}
            folder="public/encyclopedie"
            className={edit ? "edit prose" : "prose"}
            placeholder="Écrivez le contenu de la page…"
            onSave={edit ? (html) => patch({ content: html }) : undefined}
          />
        </article>
        <aside className="card pad info">
          <h3>En bref</h3>
          {edit ? (
            <InfoboxEditor rows={p.infobox} onSave={(infobox) => patch({ infobox })} />
          ) : p.infobox.length ? (
            <dl>
              {p.infobox.map((r, i) => (
                <div key={i} style={{ display: "contents" }}>
                  <dt>{r.k}</dt>
                  <dd>{r.v}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="small muted">Rien à signaler.</p>
          )}
          <h3 style={{ marginTop: 18 }}>Voir aussi</h3>
          <p className="small" style={{ margin: "8px 0 0" }}>
            <Link href="/encyclopedie/carte" style={{ textDecoration: "underline" }}>
              Carte
            </Link>
            ,{" "}
            <Link href="/encyclopedie/frise" style={{ textDecoration: "underline" }}>
              Frise
            </Link>
          </p>
          {headings.length > 0 && (
            <>
              <h3 style={{ marginTop: 18 }}>Sur cette page</h3>
              <ul className="small muted" style={{ paddingLeft: 18, margin: "8px 0 0" }}>
                {headings.map((h, i) => (
                  <li key={i} dangerouslySetInnerHTML={{ __html: h }} />
                ))}
              </ul>
            </>
          )}
        </aside>
      </div>
    </>
  );
}

function InfoboxEditor({ rows, onSave }: { rows: { k: string; v: string }[]; onSave: (r: { k: string; v: string }[]) => Promise<void> }) {
  const [r, setR] = useState(rows);
  const commit = (next: { k: string; v: string }[]) => {
    setR(next);
    onSave(next.filter((x) => x.k || x.v));
  };
  return (
    <div style={{ display: "grid", gap: 8, marginTop: 10 }}>
      {r.map((x, i) => (
        <div key={i} style={{ display: "grid", gridTemplateColumns: "1fr 1fr 30px", gap: 6 }}>
          <input placeholder="Libellé" defaultValue={x.k} onBlur={(e) => commit(r.map((y, j) => (j === i ? { ...y, k: e.target.value } : y)))} />
          <input placeholder="Valeur" defaultValue={x.v} onBlur={(e) => commit(r.map((y, j) => (j === i ? { ...y, v: e.target.value } : y)))} />
          <button className="btn g sm" aria-label="Retirer" onClick={() => commit(r.filter((_, j) => j !== i))}>
            ✕
          </button>
        </div>
      ))}
      <button className="btn sm" onClick={() => setR([...r, { k: "", v: "" }])}>
        <Icon id="i-plus" />
        Ligne
      </button>
    </div>
  );
}
