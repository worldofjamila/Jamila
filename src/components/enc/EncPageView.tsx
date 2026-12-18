"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Art } from "@/components/Art";
import { Icon } from "@/components/icons";
import { RichText } from "@/components/RichText";
import { envolVersPantheon, prechargerEnvol } from "@/components/enc/envolPantheon";
import { createClient } from "@/lib/supabase/client";
import { mediaUrl } from "@/lib/media";
import { fromEditable, isBlank, toSafeHtml } from "@/lib/miniText";
import { pickFile, uploadImage } from "@/lib/upload";
import type { EncPage, InfoItem } from "@/lib/types";

// Jeu de piste : sur la page « La Magie » seulement, le losange bleu sous le titre mène au Panthéon.
const sansAccent = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
const estMagie = (p: EncPage) => ["la magie", "magie"].includes(sansAccent(p.title));
// Jeu de piste : sur la page « Jamila » seulement, « /79 » est écrit à l'encre dorée tout en bas.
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
  const showToc = !p.infobox.some((x) => "toc" in x);
  const hasSheets = p.infobox.some((x) => !("toc" in x));
  const headings = Array.from(p.content.matchAll(/<h[34][^>]*>(.*?)<\/h[34]>/g)).map((m) => m[1].replace(/<[^>]+>/g, ""));

  async function patch(v: Partial<EncPage>) {
    const next = { ...p, ...v, updated_at: new Date().toISOString() };
    setP(next);
    const { error } = await supabase.from("enc_pages").update({ ...v, updated_at: next.updated_at }).eq("id", p.id);
    if (error) throw new Error(error.message);
  }
  const published = p.published !== false;
  async function togglePublished() {
    setMsg("");
    try {
      await patch({ published: !published });
      router.refresh();
    } catch (e) {
      setP(p);
      setMsg(
        /published/.test((e as Error).message)
          ? "Le choix « publiée / non publiée » demande d'abord de lancer le script SQL pages-publiees.sql dans Supabase."
          : (e as Error).message,
      );
    }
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
            <button
              className={"btn pub-toggle" + (published ? "" : " off")}
              onClick={togglePublished}
              title={published ? "Visible par les joueurs et les invités. Cliquer pour la masquer." : "Visible seulement par vous. Cliquer pour la montrer aux joueurs et aux invités."}
            >
              <Icon id={published ? "i-check" : "i-lock"} />
              {published ? "Publiée" : "Non publiée"}
            </button>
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
      {canEdit && !published && (
        <p className="pub-note">
          <Icon id="i-lock" />
          Page non publiée : seuls les maîtres du jeu la voient. Les joueurs et les invités ne la trouvent ni dans le sommaire, ni sur la carte, ni sur la frise.
        </p>
      )}
      {msg && <p className="err">{msg}</p>}
      <div className={"arti" + (!edit && !hasSheets && !(showToc && headings.length) ? " solo" : "")}>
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
        {(edit || hasSheets || (showToc && headings.length > 0)) && (
        <aside className={edit ? "card pad info" : "info sheets"}>
          {edit ? <InfoboxEditor rows={p.infobox} onSave={(infobox) => patch({ infobox })} /> : hasSheets && <InfoView rows={p.infobox} />}
          {showToc && headings.length > 0 && (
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
        )}
      </div>
      {estJamila(p) && !edit && (
        <p className="signet-79" aria-hidden="true">
          /79
        </p>
      )}
    </>
  );
}

/** Découpe la colonne de droite en rubriques ; sans titre au début, la première rubrique s'appelle « En bref ». */
function groups(rows: InfoItem[]) {
  const out: { h: string; y?: number; items: InfoItem[] }[] = [];
  for (const r of rows) {
    if ("toc" in r) continue;
    if ("h" in r) out.push({ h: r.h, y: r.y, items: [] });
    else {
      if (!out.length) out.push({ h: "En bref", items: [] });
      out[out.length - 1].items.push(r);
    }
  }
  return out.length ? out : [{ h: "En bref", items: [] }];
}

/** Longueur du texte visible (sans les balises de mise en forme). */
const visibleLength = (s: string) => s.replace(/<[^>]*>/g, "").trim().length;
/**
 * Deux colonnes côte à côte ne tiennent que pour des libellés et valeurs courts ;
 * sinon chaque libellé passe au-dessus de sa valeur, qui garde toute la largeur de la feuille.
 */
const stacked = (rows: InfoItem[]) => rows.some((r) => "k" in r && (visibleLength(r.k) > 12 || visibleLength(r.v) > 28));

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
          <section key={gi} className="info-g" style={g.y ? ({ "--y": `${g.y}px` } as React.CSSProperties) : undefined}>
            <h3>{g.h}</h3>
            {blocks.length === 0 && <p className="small muted">Rien à signaler.</p>}
            {blocks.map((b, bi) =>
              typeof b === "string" ? (
                <p key={bi} className="info-t" dangerouslySetInnerHTML={{ __html: toSafeHtml(b) }} />
              ) : (
                <dl key={bi} className={stacked(b) ? "stack" : undefined}>
                  {b.map((r, i) =>
                    "k" in r ? (
                      <div key={i} style={{ display: "contents" }}>
                        <dt dangerouslySetInnerHTML={{ __html: toSafeHtml(r.k) }} />
                        <dd dangerouslySetInnerHTML={{ __html: toSafeHtml(r.v) }} />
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
  // Le réglage « Sur cette page » est gardé à part ; une page peut n'avoir aucune feuille.
  const [toc, setToc] = useState(() => !rows.some((x) => "toc" in x));
  const [r, setR] = useState<InfoItem[]>(() => {
    const list = rows.filter((x) => !("toc" in x));
    return !list.length || "h" in list[0] ? list : [{ h: "En bref" }, ...list];
  });
  const save = (next: InfoItem[], withToc = toc) =>
    onSave([
      ...next.filter((x) => ("toc" in x ? false : "h" in x ? x.h.trim() : "t" in x ? !isBlank(x.t) : !isBlank(x.k) || !isBlank(x.v))),
      ...(withToc ? [] : [{ toc: false } as const]),
    ]);
  // Les champs mis en forme gardent leur propre contenu : on les recrée quand l'ordre des lignes change.
  const [ver, setVer] = useState(0);
  const commit = (next: InfoItem[]) => {
    setR(next);
    setVer((v) => v + 1);
    save(next);
  };
  const [marks, setMarks] = useState({ bold: false, italic: false, underline: false });
  useEffect(() => {
    const sync = () => {
      const inField = !!document.activeElement?.closest?.(".ie .mini");
      setMarks({
        bold: inField && document.queryCommandState("bold"),
        italic: inField && document.queryCommandState("italic"),
        underline: inField && document.queryCommandState("underline"),
      });
    };
    document.addEventListener("selectionchange", sync);
    return () => document.removeEventListener("selectionchange", sync);
  }, []);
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
      <div className="ie-fmt" role="toolbar" aria-label="Mise en forme du texte">
        {(
          [
            ["bold", "G", "Gras (Ctrl+B)"],
            ["italic", "I", "Italique (Ctrl+I)"],
            ["underline", "S", "Souligné (Ctrl+U)"],
          ] as const
        ).map(([cmd, label, title]) => (
          <button
            key={cmd}
            type="button"
            className={"btn g sm fmt-" + cmd + (marks[cmd] ? " on" : "")}
            title={title}
            aria-pressed={marks[cmd]}
            // mousedown + preventDefault : le champ garde le curseur et la sélection.
            onMouseDown={(e) => {
              e.preventDefault();
              if (document.activeElement?.closest?.(".ie .mini")) format(cmd);
            }}
          >
            {label}
          </button>
        ))}
        <span className="small muted">Sélectionnez du texte puis choisissez une mise en forme.</span>
      </div>
      {r.map((x, i) =>
        "h" in x ? (
          <div key={`${ver}-${i}`} className="ie-row ie-h">
            <input placeholder="Titre de la rubrique" value={x.h} onChange={(e) => set(i, { ...x, h: e.target.value })} onBlur={() => save(r)} />
            {tools(i)}
            <label className="ie-y" title="Laisse un espace au-dessus de cette feuille pour l'afficher plus bas dans la colonne (sur ordinateur).">
              Hauteur : descendre de
              <input
                type="number"
                min={0}
                max={5000}
                step={20}
                inputMode="numeric"
                value={x.y ?? 0}
                onChange={(e) => {
                  const y = Math.max(0, Math.min(5000, Math.round(Number(e.target.value) || 0)));
                  set(i, y ? { h: x.h, y } : { h: x.h });
                }}
                onBlur={() => save(r)}
              />
              px
            </label>
          </div>
        ) : "t" in x ? (
          <div key={`${ver}-${i}`} className="ie-row ie-t">
            <MiniField multiline placeholder="Texte libre" value={x.t} onChange={(t) => set(i, { t })} onBlur={() => save(r)} />
            {tools(i)}
          </div>
        ) : "toc" in x ? null : (
          <div key={`${ver}-${i}`} className="ie-row ie-kv">
            <MiniField placeholder="Libellé" value={x.k} onChange={(k) => set(i, { ...x, k })} onBlur={() => save(r)} />
            <MiniField placeholder="Valeur" value={x.v} onChange={(v) => set(i, { ...x, v })} onBlur={() => save(r)} />
            {tools(i)}
          </div>
        ),
      )}
      <div className="ie-add">
        <button className="btn sm" onClick={() => setR([...(r.length ? r : [{ h: "En bref" }]), { k: "", v: "" }])}>
          <Icon id="i-plus" />
          Ligne
        </button>
        <button className="btn sm" onClick={() => setR([...(r.length ? r : [{ h: "En bref" }]), { t: "" }])}>
          <Icon id="i-plus" />
          Texte
        </button>
        <button className="btn sm" onClick={() => setR([...r, { h: "Nouvelle rubrique" }])}>
          <Icon id="i-plus" />
          Rubrique
        </button>
      </div>
      {r.length === 0 && <p className="small muted ie-empty">Aucune feuille sur cette page. Ajoutez une rubrique pour en épingler une.</p>}
      <label className="ie-toc">
        <input
          type="checkbox"
          checked={toc}
          onChange={(e) => {
            setToc(e.target.checked);
            save(r, e.target.checked);
          }}
        />
        Afficher la feuille « Sur cette page » (liste des titres du texte)
      </label>
    </div>
  );
}

type Fmt = "bold" | "italic" | "underline";

/** Applique gras / italique / souligné à la sélection du champ en cours (balises <b>, <i>, <u>). */
function format(cmd: Fmt) {
  document.execCommand("styleWithCSS", false, "false");
  document.execCommand(cmd);
}

/** Champ d'une ligne (ou de plusieurs) qui accepte le gras, l'italique et le souligné. */
function MiniField({
  value,
  placeholder,
  multiline = false,
  onChange,
  onBlur,
}: {
  value: string;
  placeholder: string;
  multiline?: boolean;
  onChange: (v: string) => void;
  onBlur: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const first = useRef(value);
  // Le contenu n'est écrit qu'à l'ouverture : ensuite, c'est le navigateur qui tient le texte (sinon le curseur saute).
  useEffect(() => {
    if (ref.current) ref.current.innerHTML = toSafeHtml(first.current);
  }, []);
  return (
    <div
      ref={ref}
      className={"mini" + (multiline ? " multi" : "")}
      contentEditable
      suppressContentEditableWarning
      role="textbox"
      aria-multiline={multiline}
      aria-label={placeholder}
      data-ph={placeholder}
      onInput={() => ref.current && onChange(fromEditable(ref.current))}
      onBlur={onBlur}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          if (multiline) document.execCommand("insertLineBreak");
          return;
        }
        const k = e.key.toLowerCase();
        if ((e.ctrlKey || e.metaKey) && !e.altKey && (k === "b" || k === "i" || k === "u")) {
          e.preventDefault();
          format(k === "b" ? "bold" : k === "i" ? "italic" : "underline");
        }
      }}
      onPaste={(e) => {
        // On colle le texte seul, sans la mise en forme de la page d'origine.
        e.preventDefault();
        document.execCommand("insertText", false, e.clipboardData.getData("text/plain"));
      }}
    />
  );
}
