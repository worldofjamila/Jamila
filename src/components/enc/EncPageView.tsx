"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Art } from "@/components/Art";
import { Icon } from "@/components/icons";
import { RichText } from "@/components/RichText";
import { envolVersPantheon, prechargerEnvol } from "@/components/enc/envolPantheon";
import { createClient } from "@/lib/supabase/client";
import { mediaUrl } from "@/lib/media";
import { pickFile, uploadImage } from "@/lib/upload";
import type { EncPage, InfoItem } from "@/lib/types";

// Jeu de piste : sur la page « La Magie » seulement, le losange bleu sous le titre mène au Panthéon.
const sansAccent = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
const estMagie = (p: EncPage) => ["la magie", "magie"].includes(sansAccent(p.title));
// Jeu de piste : sur la page « Jamila » seulement, un signet en tissu rouge dépasse tout en bas, marqué « /79 ».
const estJamila = (p: EncPage) => ["jamila", "le monde de jamila"].includes(sansAccent(p.title));

export function EncPageView({ page, canEdit, startEditing }: { page: EncPage; canEdit: boolean; startEditing?: boolean }) {
  const router = useRouter();
  const [p, setP] = useState(page);
  const [edit, setEdit] = useState(!!startEditing && canEdit);
  const [msg, setMsg] = useState("");
  const supabase = createClient();
  const magie = estMagie(p) && !edit;
  useEffect(() => {
    if (magie) prechargerEnvol();
  }, [magie]);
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
            <h2 className={magie ? "orn-h" : undefined}>
              {p.title}
              {magie && (
                <Link
                  href="/pantheon"
                  className="orn-lien"
                  aria-label="Losange"
                  prefetch={false}
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
                    e.preventDefault();
                    envolVersPantheon(router);
                  }}
                />
              )}
            </h2>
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
        <aside className={edit ? "card pad info" : "info sheets"}>
          {edit ? <InfoboxEditor rows={p.infobox} onSave={(infobox) => patch({ infobox })} /> : <InfoView rows={p.infobox} />}
          {headings.length > 0 && (
            <section className="info-g">
              <h3>Sur cette page</h3>
              <ul className="small muted" style={{ paddingLeft: 18, margin: "8px 0 0" }}>
                {headings.map((h, i) => (
                  <li key={i} dangerouslySetInnerHTML={{ __html: h }} />
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>
      {estJamila(p) && !edit && (
        <div className="signet-79" aria-hidden="true">
          <span>/79</span>
        </div>
      )}
    </>
  );
}

/** Découpe la colonne de droite en rubriques ; sans titre au début, la première rubrique s'appelle « En bref ». */
function groups(rows: InfoItem[]) {
  const out: { h: string; items: InfoItem[] }[] = [];
  for (const r of rows) {
    if ("h" in r) out.push({ h: r.h, items: [] });
    else {
      if (!out.length) out.push({ h: "En bref", items: [] });
      out[out.length - 1].items.push(r);
    }
  }
  return out.length ? out : [{ h: "En bref", items: [] }];
}

function InfoView({ rows }: { rows: InfoItem[] }) {
  return (
    <>
      {groups(rows).map((g, gi) => {
        // Les lignes libellé/valeur consécutives forment un tableau ; le texte libre s'intercale.
        const blocks: (InfoItem[] | string)[] = [];
        for (const r of g.items) {
          if ("t" in r) blocks.push(r.t);
          else if ("k" in r) {
            const last = blocks[blocks.length - 1];
            if (Array.isArray(last)) last.push(r);
            else blocks.push([r]);
          }
        }
        return (
          <section key={gi} className="info-g">
            <h3>{g.h}</h3>
            {blocks.length === 0 && <p className="small muted">Rien à signaler.</p>}
            {blocks.map((b, bi) =>
              typeof b === "string" ? (
                <p key={bi} className="info-t">
                  {b}
                </p>
              ) : (
                <dl key={bi}>
                  {b.map((r, i) =>
                    "k" in r ? (
                      <div key={i} style={{ display: "contents" }}>
                        <dt>{r.k}</dt>
                        <dd>{r.v}</dd>
                      </div>
                    ) : null,
                  )}
                </dl>
              ),
            )}
          </section>
        );
      })}
    </>
  );
}

function InfoboxEditor({ rows, onSave }: { rows: InfoItem[]; onSave: (r: InfoItem[]) => Promise<void> }) {
  const [r, setR] = useState<InfoItem[]>(() => (rows.length && "h" in rows[0] ? rows : [{ h: "En bref" }, ...rows]));
  const save = (next: InfoItem[]) => onSave(next.filter((x) => ("h" in x ? x.h.trim() : "t" in x ? x.t.trim() : x.k || x.v)));
  const commit = (next: InfoItem[]) => {
    setR(next);
    save(next);
  };
  const set = (i: number, v: InfoItem) => setR(r.map((y, j) => (j === i ? v : y)));
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= r.length) return;
    const next = [...r];
    [next[i], next[j]] = [next[j], next[i]];
    commit(next);
  };
  const tools = (i: number) => (
    <span className="ie-tools">
      <button className="btn g sm" title="Monter" disabled={i === 0} onClick={() => move(i, -1)}>
        ↑
      </button>
      <button className="btn g sm" title="Descendre" disabled={i === r.length - 1} onClick={() => move(i, 1)}>
        ↓
      </button>
      <button className="btn g sm" title="Retirer" onClick={() => commit(r.filter((_, j) => j !== i))}>
        ✕
      </button>
    </span>
  );
  return (
    <div className="ie">
      {r.map((x, i) =>
        "h" in x ? (
          <div key={i} className="ie-row ie-h">
            <input placeholder="Titre de la rubrique" value={x.h} onChange={(e) => set(i, { h: e.target.value })} onBlur={() => save(r)} />
            {tools(i)}
          </div>
        ) : "t" in x ? (
          <div key={i} className="ie-row ie-t">
            <textarea placeholder="Texte libre" rows={3} value={x.t} onChange={(e) => set(i, { t: e.target.value })} onBlur={() => save(r)} />
            {tools(i)}
          </div>
        ) : (
          <div key={i} className="ie-row ie-kv">
            <input placeholder="Libellé" value={x.k} onChange={(e) => set(i, { ...x, k: e.target.value })} onBlur={() => save(r)} />
            <input placeholder="Valeur" value={x.v} onChange={(e) => set(i, { ...x, v: e.target.value })} onBlur={() => save(r)} />
            {tools(i)}
          </div>
        ),
      )}
      <div className="ie-add">
        <button className="btn sm" onClick={() => setR([...r, { k: "", v: "" }])}>
          <Icon id="i-plus" />
          Ligne
        </button>
        <button className="btn sm" onClick={() => setR([...r, { t: "" }])}>
          <Icon id="i-plus" />
          Texte
        </button>
        <button className="btn sm" onClick={() => setR([...r, { h: "Nouvelle rubrique" }])}>
          <Icon id="i-plus" />
          Rubrique
        </button>
      </div>
    </div>
  );
}
