"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Art } from "@/components/Art";
import { Icon } from "@/components/icons";
import { Modal } from "@/components/Modal";
import { createClient } from "@/lib/supabase/client";
import { mediaUrl } from "@/lib/media";
import { pickFile, uploadImage } from "@/lib/upload";
import type { Era, EventRow } from "@/lib/types";

type Props = { eras: Era[]; events: EventRow[]; pages: { slug: string; title: string }[]; canEdit: boolean };

const blankEvent = (): Omit<EventRow, "id"> => ({ year: 0, year_label: "", title: "", category: "Politique", description: "", image: "", page_slug: null, highlight: false });

export function Timeline({ eras, events, pages, canEdit }: Props) {
  const router = useRouter();
  const sorted = useMemo(() => [...events].sort((a, b) => a.year - b.year), [events]);
  const [sel, setSel] = useState<string | null>(sorted[sorted.length - 1]?.id ?? null);
  const [flt, setFlt] = useState("all");
  const [form, setForm] = useState<null | (Omit<EventRow, "id"> & { id?: string })>(null);
  const [eraForm, setEraForm] = useState(false);
  const [err, setErr] = useState("");
  const supabase = createClient();

  const cats = Array.from(new Set(sorted.map((e) => e.category))).filter(Boolean);
  const years = [...sorted.map((e) => e.year), ...eras.flatMap((e) => [e.start_year, e.end_year])];
  const min = years.length ? Math.min(...years) : 0,
    max = years.length ? Math.max(...years) : 100;
  const pos = (y: number) => (max === min ? 50 : 3 + ((y - min) / (max - min)) * 92);
  const ev = sorted.find((e) => e.id === sel);

  async function saveEvent(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    const { id, ...row } = form;
    const { error } = id ? await supabase.from("events").update(row).eq("id", id) : await supabase.from("events").insert(row);
    if (error) return setErr(error.message);
    setForm(null);
    router.refresh();
  }
  async function delEvent(id: string) {
    if (!confirm("Supprimer cet événement ?")) return;
    await supabase.from("events").delete().eq("id", id);
    setSel(null);
    router.refresh();
  }

  return (
    <>
      <div className="ph">
        <div>
          <h2>Frise chronologique</h2>
          <p>{sorted.length ? `De ${sorted[0].year_label || sorted[0].year} à ${sorted[sorted.length - 1].year_label || sorted[sorted.length - 1].year}.` : "Aucun événement pour l'instant."}</p>
        </div>
        {canEdit && (
          <div className="acts">
            <button className="btn" onClick={() => setEraForm(true)}>
              Époques
            </button>
            <button className="btn" onClick={() => (setErr(""), setForm(blankEvent()))}>
              <Icon id="i-plus" />
              Événement
            </button>
          </div>
        )}
      </div>
      {cats.length > 1 && (
        <div className="chips">
          <span className={"chip" + (flt === "all" ? " on" : "")} onClick={() => setFlt("all")}>
            Tout
          </span>
          {cats.map((c) => (
            <span key={c} className={"chip" + (flt === c ? " on" : "")} onClick={() => setFlt(c)}>
              {c}
            </span>
          ))}
        </div>
      )}
      <div className="card pad scroll">
        <div className="ft">
          {eras.map((e) => (
            <div
              key={e.id}
              className="era"
              style={{ left: `${pos(e.start_year)}%`, width: `calc(${pos(e.end_year) - pos(e.start_year)}% - 4px)`, background: e.color, color: e.color === "#141414" ? "#F1E3BE" : "#141414" }}
            >
              {e.name}
            </div>
          ))}
          <div className="axis" />
          {sorted.map((e) => (
            <div
              key={e.id}
              className={"ev" + (e.highlight ? " hi" : "") + (e.id === sel ? " sel" : "") + (pos(e.year) > 82 ? " end" : "")}
              style={{ left: `${pos(e.year)}%`, opacity: flt !== "all" && e.category !== flt ? 0.25 : undefined }}
              tabIndex={0}
              onClick={() => setSel(e.id)}
              onKeyDown={(k) => k.key === "Enter" && setSel(e.id)}
            >
              <i />
              <span>
                <b>{e.year_label || e.year}</b>
                {e.title}
              </span>
            </div>
          ))}
        </div>
      </div>
      {ev && (
        <div className="card evd">
          {ev.image ? (
            <div className="art">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={mediaUrl(ev.image)} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            </div>
          ) : (
            <Art seed={ev.id} />
          )}
          <div style={{ display: "grid", gap: 8 }}>
            <div className="meta">
              <span className="badge">{ev.year_label || ev.year}</span>
              <span className="badge b">{ev.category}</span>
            </div>
            <h3 style={{ fontSize: 22 }}>{ev.title}</h3>
            <p style={{ margin: 0, maxWidth: "62ch", whiteSpace: "pre-line" }}>{ev.description}</p>
            <div className="acts">
              {ev.page_slug && (
                <Link className="btn sm" href={`/encyclopedie/pages/${ev.page_slug}`}>
                  Page liée
                </Link>
              )}
              {canEdit && (
                <>
                  <button className="btn sm" onClick={() => (setErr(""), setForm({ ...ev }))}>
                    <Icon id="i-edit" />
                    Modifier
                  </button>
                  <button className="btn sm g" onClick={() => delEvent(ev.id)}>
                    Supprimer
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {form && (
        <Modal title={form.id ? "Modifier l'événement" : "Nouvel événement"} onClose={() => setForm(null)}>
          <form onSubmit={saveEvent} style={{ display: "grid", gap: 12 }}>
            <div className="g2">
              <label className="field">
                Année (nombre, pour le classement)
                <input type="number" required value={form.year} onChange={(e) => setForm({ ...form, year: +e.target.value })} />
              </label>
              <label className="field">
                Date affichée
                <input placeholder="ex. An 612" value={form.year_label} onChange={(e) => setForm({ ...form, year_label: e.target.value })} />
              </label>
            </div>
            <label className="field">
              Titre
              <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </label>
            <div className="g2">
              <label className="field">
                Catégorie
                <input list="cats" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
                <datalist id="cats">
                  {["Politique", "Magie", "Campagne", ...cats].filter((v, i, a) => a.indexOf(v) === i).map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </label>
              <label className="field">
                Page liée
                <select className="in" value={form.page_slug ?? ""} onChange={(e) => setForm({ ...form, page_slug: e.target.value || null })}>
                  <option value="">Aucune</option>
                  {pages.map((p) => (
                    <option key={p.slug} value={p.slug}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="field">
              Description
              <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </label>
            <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <input type="checkbox" checked={form.highlight} onChange={(e) => setForm({ ...form, highlight: e.target.checked })} />
              Mettre en valeur (point bleu)
            </label>
            <div className="acts">
              <button
                type="button"
                className="btn"
                onClick={async () => {
                  const f = await pickFile();
                  if (!f) return;
                  try {
                    const { path } = await uploadImage(f, "public/frise");
                    setForm((v) => (v ? { ...v, image: path } : v));
                  } catch (x) {
                    setErr((x as Error).message);
                  }
                }}
              >
                <Icon id="i-img" />
                {form.image ? "Changer l'image" : "Ajouter une image"}
              </button>
              {form.image && (
                <button type="button" className="btn g" onClick={() => setForm({ ...form, image: "" })}>
                  Retirer l&apos;image
                </button>
              )}
            </div>
            {err && <p className="err">{err}</p>}
            <div className="acts">
              <button className="btn p">Enregistrer</button>
              <button type="button" className="btn g" onClick={() => setForm(null)}>
                Annuler
              </button>
            </div>
          </form>
        </Modal>
      )}

      {eraForm && <EraEditor eras={eras} onClose={() => (setEraForm(false), router.refresh())} />}
    </>
  );
}

function EraEditor({ eras, onClose }: { eras: Era[]; onClose: () => void }) {
  const [rows, setRows] = useState<(Omit<Era, "id"> & { id?: string })[]>(eras);
  const [err, setErr] = useState("");
  const supabase = createClient();
  async function save() {
    for (const r of rows) {
      const { id, ...row } = r;
      const { error } = id ? await supabase.from("eras").update(row).eq("id", id) : await supabase.from("eras").insert(row);
      if (error) return setErr(error.message);
    }
    const gone = eras.filter((e) => !rows.some((r) => r.id === e.id));
    for (const g of gone) await supabase.from("eras").delete().eq("id", g.id);
    onClose();
  }
  return (
    <Modal title="Époques de la frise" onClose={onClose}>
      {rows.map((r, i) => (
        <div key={i} style={{ display: "grid", gridTemplateColumns: "1fr 90px 90px 44px 34px", gap: 8, alignItems: "end" }}>
          <label className="field">
            Nom
            <input value={r.name} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
          </label>
          <label className="field">
            Début
            <input type="number" value={r.start_year} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, start_year: +e.target.value } : x)))} />
          </label>
          <label className="field">
            Fin
            <input type="number" value={r.end_year} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, end_year: +e.target.value } : x)))} />
          </label>
          <input type="color" value={r.color} aria-label="Couleur" onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, color: e.target.value } : x)))} />
          <button type="button" className="btn g sm" aria-label="Supprimer" onClick={() => setRows(rows.filter((_, j) => j !== i))}>
            ✕
          </button>
        </div>
      ))}
      <button type="button" className="btn" onClick={() => setRows([...rows, { name: "Nouvelle époque", start_year: 0, end_year: 100, color: "#E6D3A6" }])}>
        <Icon id="i-plus" />
        Ajouter une époque
      </button>
      {err && <p className="err">{err}</p>}
      <div className="acts">
        <button className="btn p" onClick={save}>
          Enregistrer
        </button>
      </div>
    </Modal>
  );
}
