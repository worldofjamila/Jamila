"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Art } from "@/components/Art";
import { CarteCachee } from "@/components/CarteCachee";
import { Icon } from "@/components/icons";
import { Modal } from "@/components/Modal";
import { createClient } from "@/lib/supabase/client";
import { compareDates, dateJamilienne, MOIS, NOMS_MOIS } from "@/lib/jamilien";
import { mediaUrl } from "@/lib/media";
import { pickFile, uploadImage } from "@/lib/upload";
import type { Era, EraKind, EventRow } from "@/lib/types";

type Props = { eras: Era[]; events: EventRow[]; pages: { slug: string; title: string }[]; canEdit: boolean };

// Jeu de piste des Sceaux Jumeaux : un événement fantôme (hors base) dont la couronne ouvre une carte cachée.
const COURONNEMENT: EventRow = { id: "couronnement-oublie", year: 233, year_label: "", month: null, day: null, title: "Le couronnement oublié", category: "", description: "", image: "", page_slug: null, highlight: false };

const blankEvent = (): Omit<EventRow, "id"> => ({ year: 0, year_label: "", month: null, day: null, title: "", category: "Politique", description: "", image: "", page_slug: null, highlight: false });

export function Timeline({ eras, events, pages, canEdit }: Props) {
  const router = useRouter();
  const sorted = useMemo(() => [...events].sort(compareDates), [events]);
  const [carte, setCarte] = useState<null | 3 | 6>(null);
  const [sel, setSel] = useState<string | null>(sorted[sorted.length - 1]?.id ?? null);
  const [flt, setFlt] = useState("all");
  const [form, setForm] = useState<null | (Omit<EventRow, "id"> & { id?: string })>(null);
  const [eraForm, setEraForm] = useState(false);
  const [err, setErr] = useState("");
  const supabase = createClient();

  const cats = Array.from(new Set(sorted.map((e) => e.category))).filter(Boolean);
  const [zoom, setZoom] = useState(1);
  const lay = useMemo(() => layout(eras, [...sorted, COURONNEMENT].sort(compareDates), ZOOMS[zoom]), [eras, sorted, zoom]);
  const ev = sorted.find((e) => e.id === sel);
  const scroller = useRef<HTMLDivElement>(null);
  // Au chargement et au changement de zoom, on montre l'événement sélectionné.
  useEffect(() => {
    const el = scroller.current;
    const e = sorted.find((x) => x.id === sel);
    if (el && e) el.scrollLeft = lay.x(e.year) - el.clientWidth / 2;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoom]);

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
          <p>{sorted.length ? `De ${dateJamilienne(sorted[0])} à ${dateJamilienne(sorted[sorted.length - 1])}.` : "Aucun événement pour l'instant."}</p>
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
      <div className="tl-zoom">
        <span>Zoom</span>
        <button type="button" className="btn sm" disabled={zoom === 0} onClick={() => setZoom(zoom - 1)} aria-label="Dézoomer">
          −
        </button>
        <button type="button" className="btn sm" disabled={zoom === ZOOMS.length - 1} onClick={() => setZoom(zoom + 1)} aria-label="Zoomer">
          +
        </button>
      </div>
      <div className="card tl-scroll" ref={scroller}>
        <div className="tl" style={{ width: lay.width, height: lay.height }}>
          {lay.ticks.map((t) => (
            <div key={t.y} className={"tl-tick" + (t.major ? " maj" : "")} style={{ left: lay.x(t.y), top: lay.axisY }}>
              {t.major && <span>{t.y === 0 ? 1 : t.y}</span>}
            </div>
          ))}
          {lay.bands.map((b) => (
            <div key={b.kind} className="tl-band" style={{ top: b.top, height: b.height }}>
              <span>{BAND_LABEL[b.kind]}</span>
            </div>
          ))}
          {lay.eras.map(({ e, top }) => (
            <div
              key={e.id}
              className={"tl-era k-" + (e.kind ?? "ere")}
              style={{ left: lay.x(e.start_year), width: Math.max(lay.x(e.end_year) - lay.x(e.start_year), 3), top, ["--c" as string]: e.color }}
              title={`${e.name} (${e.start_year} à ${e.end_year})`}
            >
              <b>{e.name}</b>
              <small>
                {e.start_year} à {e.end_year}
              </small>
            </div>
          ))}
          <div className="tl-axis" style={{ top: lay.axisY }} />
          {/* Les racines de l'histoire, avant le premier événement : ouvre une carte cachée. */}
          <button type="button" className="tl-racine" style={{ top: lay.axisY }} aria-label="Les racines de l'histoire" title="Les racines de l'histoire" onClick={() => setCarte(6)}>
            <svg viewBox="0 0 40 46" width="34" height="40" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 0 V14 C20 22 12 24 8 32 C6 36 7 40 4 44 M20 14 C21 24 28 26 30 34 C31 38 34 40 36 44 M20 10 C20 26 19 34 21 45 M8 32 C4 31 2 33 1 35 M30 34 C34 33 37 34 39 36" />
            </svg>
          </button>
          {lay.events.map(({ e, row, top }) =>
            e.id === COURONNEMENT.id ? (
              <div
                key={e.id}
                className="tl-ev tl-fantome"
                style={{ left: lay.x(e.year), top, height: lay.axisY - top, opacity: flt !== "all" ? 0.25 : undefined, zIndex: 100 - row }}
                tabIndex={0}
                role="button"
                aria-label={e.title}
                onClick={() => setCarte(3)}
                onKeyDown={(k) => k.key === "Enter" && setCarte(3)}
              >
                <span>
                  <b>???</b> {e.title}
                  <svg className="tl-couronne" viewBox="0 0 24 18" width="15" height="11" aria-hidden="true">
                    <path d="M2 16 L1 4 L7 9 L12 1 L17 9 L23 4 L22 16 Z" fill="#c9a227" stroke="#6b5332" strokeWidth="1.3" strokeLinejoin="round" />
                  </svg>
                </span>
                <i />
              </div>
            ) : (
            <div
              key={e.id}
              className={"tl-ev" + (e.highlight ? " hi" : "") + (e.id === sel ? " sel" : "") + (/^naissance/i.test(e.category) ? " nai" : "")}
              style={{ left: lay.x(e.year), top, height: lay.axisY - top, opacity: flt !== "all" && e.category !== flt ? 0.25 : undefined, zIndex: 100 - row }}
              tabIndex={0}
              onClick={() => setSel(e.id)}
              onKeyDown={(k) => k.key === "Enter" && setSel(e.id)}
            >
              <span>
                <b>{dateJamilienne(e)}</b> {e.title}
              </span>
              <i />
            </div>
            ),
          )}
        </div>
      </div>
      {carte && <CarteCachee n={carte} onClose={() => setCarte(null)} />}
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
              <span className="badge">{dateJamilienne(ev)}</span>
              <span className="badge b">{ev.category}</span>
            </div>
            <h3 style={{ fontSize: 22 }}>{ev.title}</h3>
            <p style={{ margin: 0, maxWidth: "62ch", whiteSpace: "pre-line" }}>{ev.description}</p>
            <div className="acts">
              {ev.page_slug && pages.some((p) => p.slug === ev.page_slug) && (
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
            <div className="g3">
              <label className="field">
                Jour
                <input type="number" min={1} max={30} placeholder="?" disabled={form.month === 0} value={form.day ?? ""} onChange={(e) => setForm({ ...form, day: e.target.value ? +e.target.value : null })} />
              </label>
              <label className="field">
                Mois
                <select className="in" value={form.month ?? ""} onChange={(e) => { const month = e.target.value === "" ? null : +e.target.value; setForm({ ...form, month, day: month === 0 ? null : form.day }); }}>
                  <option value="">?</option>
                  <option value="0">Jour du renouveau</option>
                  {MOIS.map((m, i) => (
                    <option key={m} value={i + 1}>
                      {m} - {NOMS_MOIS[i]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                Année
                <input type="number" required value={form.year} onChange={(e) => setForm({ ...form, year: +e.target.value })} />
              </label>
            </div>
            <p className="muted" style={{ margin: 0, fontSize: 13 }}>
              Date affichée : <b>{dateJamilienne(form)}</b>
            </p>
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
        <div key={i} style={{ display: "grid", gridTemplateColumns: "1fr 110px 80px 80px 44px 34px", gap: 8, alignItems: "end" }}>
          <label className="field">
            Nom
            <input value={r.name} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
          </label>
          <label className="field">
            Type
            <select className="in" value={r.kind ?? "ere"} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, kind: e.target.value as EraKind } : x)))}>
              <option value="ere">Ère</option>
              <option value="guerre">Guerre</option>
              <option value="regne">Règne</option>
            </select>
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
      <button type="button" className="btn" onClick={() => setRows([...rows, { name: "Nouvelle époque", start_year: 0, end_year: 100, color: "#E6D3A6", kind: "ere" }])}>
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

/* ---------- Mise en page de la frise ---------- */

const ZOOMS = [1.5, 3, 6]; // pixels par année
const PAD = 60;
const LANE = 40; // hauteur d'une ligne d'époques
const ROW = 26; // hauteur d'une ligne d'événements
const KINDS: EraKind[] = ["ere", "guerre", "regne"];
const BAND_LABEL: Record<EraKind, string> = { ere: "Ères", guerre: "Guerres", regne: "Règnes" };

/** Range des intervalles dans le moins de lignes possible, sans chevauchement. */
function pack<T>(items: T[], from: (t: T) => number, to: (t: T) => number, gap: number) {
  const ends: number[] = [];
  return items.map((it) => {
    let row = ends.findIndex((end) => end + gap <= from(it));
    if (row < 0) row = ends.push(-Infinity) - 1;
    ends[row] = to(it);
    return { it, row };
  });
}

function layout(eras: Era[], events: EventRow[], px: number) {
  const years = [...events.map((e) => e.year), ...eras.flatMap((e) => [e.start_year, e.end_year])];
  const min = Math.floor((years.length ? Math.min(...years) : 0) / 50) * 50;
  const max = Math.ceil((years.length ? Math.max(...years) : 100) / 50) * 50;
  const x = (y: number) => PAD + (y - min) * px;
  const width = x(max) + PAD;

  // Bandes du haut (ères, guerres) et du bas (règnes)
  const bands: { kind: EraKind; top: number; height: number }[] = [];
  const placedEras: { e: Era; top: number }[] = [];
  let placedEvents: { e: EventRow; row: number; top: number }[] = [];
  let y = 26;
  let axisY = 0;
  for (const kind of KINDS) {
    const list = eras.filter((e) => (e.kind ?? "ere") === kind).sort((a, b) => a.start_year - b.start_year);
    if (kind === "regne") {
      // Les événements se placent entre les bandes du haut et l'axe.
      const rows = pack(events, (e) => x(e.year) - 6, (e) => x(e.year) - 6 + labelWidth(e), 8);
      const nRows = rows.reduce((m, r) => Math.max(m, r.row + 1), 0);
      const evTop = y + 10;
      axisY = evTop + nRows * ROW + 24;
      placedEvents = rows.map(({ it, row }) => ({ e: it, row, top: axisY - 24 - (row + 1) * ROW }));
      y = axisY + 52;
    }
    if (!list.length) continue;
    const packed = pack(list, (e) => x(e.start_year), (e) => Math.max(x(e.end_year), x(e.start_year) + e.name.length * 7.2 + 12), 2);
    const lanes = packed.reduce((m, r) => Math.max(m, r.row + 1), 0);
    bands.push({ kind, top: y - 4, height: lanes * LANE + 8 });
    for (const { it, row } of packed) placedEras.push({ e: it, top: y + row * LANE });
    y += lanes * LANE + 18;
  }
  const out = { x, width, height: y + 6, axisY, bands, eras: placedEras, events: placedEvents, ticks: [] as { y: number; major: boolean }[] };
  const step = px < 2 ? 10 : 5;
  for (let t = min; t <= max; t += step) out.ticks.push({ y: t, major: t % 50 === 0 });
  return out;
}

function labelWidth(e: EventRow) {
  return (dateJamilienne(e).length + e.title.length + 1) * 6.6 + 22 + (e.id === COURONNEMENT.id ? 18 : 0);
}
