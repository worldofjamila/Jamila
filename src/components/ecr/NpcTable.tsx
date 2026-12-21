"use client";
/* Mode « En jeu » d'un scénario : tableau des personnages créés par le MJ (PNJ). */
import { Fragment, useMemo, useState } from "react";
import { Icon } from "@/components/icons";
import type { ScenarioCharacter } from "@/lib/types";

type Col = "domain" | "country" | "name" | "firstname" | "role" | "grp" | "state";
const COLS: { k: Col; n: string; tag?: boolean }[] = [
  { k: "domain", n: "Domaine", tag: true },
  { k: "country", n: "Pays", tag: true },
  { k: "name", n: "Nom" },
  { k: "firstname", n: "Prénom" },
  { k: "role", n: "Description" },
  { k: "grp", n: "Groupe", tag: true },
  { k: "state", n: "État", tag: true },
];
const FILTERS: Col[] = ["domain", "country", "grp", "state"];
const SUGGEST: Partial<Record<Col, string[]>> = {
  domain: ["Commerce", "Guerre", "Guilde", "Magie", "Paysan", "Politique"],
  country: ["Awtara", "Isod", "Jamila", "Kauh", "Kibba", "Neutre", "Ost"],
  state: ["Connue", "Inconnue"],
};

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
const val = (c: ScenarioCharacter, k: Col) => (c[k] ?? "") as string;

/* Couleurs des étiquettes : [fond, texte]. Les valeurs inconnues reçoivent une couleur stable tirée de leur nom. */
const KNOWN: Record<string, [string, string]> = {
  commerce: ["#fbe3a1", "#5a4100"],
  guerre: ["#f6c3bd", "#8a1f1f"],
  guilde: ["#c9e7b5", "#2f5a1e"],
  magie: ["#e2d1f2", "#4d2a6e"],
  paysan: ["#7a3e10", "#fff3e0"],
  politique: ["#c3daf2", "#1d3d66"],
  awtara: ["#c3daf2", "#1d3d66"],
  jamila: ["#c9e7b5", "#2f5a1e"],
  neutre: ["#f9cfae", "#7a3a0c"],
  kauh: ["#f6c3bd", "#8a1f1f"],
  ost: ["#fbe3a1", "#5a4100"],
  kibba: ["#e2d1f2", "#4d2a6e"],
  isod: ["#e6e2da", "#3a3328"],
  connue: ["#cde9c2", "#2f5a1e"],
  inconnue: ["#b3262d", "#fff"],
  dirigeant: ["#fbe3a1", "#5a4100"],
};
const PALETTE: [string, string][] = [
  ["#28566a", "#eaf6fb"],
  ["#e2d1f2", "#4d2a6e"],
  ["#f1e2b8", "#5a4100"],
  ["#c3daf2", "#1d3d66"],
  ["#d4e7d0", "#2f5a1e"],
  ["#f2d0dc", "#7a1f45"],
  ["#5d4a8a", "#f2edff"],
  ["#e6e2da", "#3a3328"],
];
function tagColor(v: string): [string, string] {
  const n = norm(v);
  if (KNOWN[n]) return KNOWN[n];
  if (n.startsWith("inconnu")) return KNOWN.inconnue;
  if (n.startsWith("connu")) return n.includes(":") ? ["#c3daf2", "#1d3d66"] : KNOWN.connue;
  let h = 0;
  for (const ch of n) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return PALETTE[h % PALETTE.length];
}
function Tag({ v }: { v: string }) {
  if (!v) return <span className="scp-tag none">—</span>;
  const [bg, fg] = tagColor(v);
  return (
    <span className="scp-tag" style={{ background: bg, color: fg }}>
      {v}
    </span>
  );
}

type NewNpc = Record<Col, string>;
const EMPTY: NewNpc = { domain: "", country: "", name: "", firstname: "", role: "", grp: "", state: "" };

type Props = {
  chars: ScenarioCharacter[];
  disabled: boolean;
  onPatch: (id: string, v: Partial<ScenarioCharacter>, delay?: number) => void;
  onAdd: (v: NewNpc) => Promise<boolean>;
  onRemove: (c: ScenarioCharacter) => void;
  DeleteButton: (p: { onConfirm: () => void }) => React.ReactNode;
};

export function NpcTable({ chars, disabled, onPatch, onAdd, onRemove, DeleteButton }: Props) {
  const [sort, setSort] = useState<{ k: Col | null; dir: 1 | -1 }>({ k: null, dir: 1 });
  const [q, setQ] = useState("");
  const [f, setF] = useState<Partial<Record<Col, string>>>({});
  const [edit, setEdit] = useState<string | null>(null);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [nw, setNw] = useState<NewNpc>(EMPTY);

  // Valeurs déjà utilisées (pour les filtres et les suggestions de saisie)
  const used = useMemo(() => {
    const m = {} as Record<Col, string[]>;
    COLS.forEach(({ k }) => {
      const seen = new Map<string, string>();
      [...(SUGGEST[k] ?? []), ...chars.map((c) => val(c, k))].forEach((v) => v.trim() && !seen.has(norm(v)) && seen.set(norm(v), v.trim()));
      m[k] = [...seen.values()].sort((a, b) => a.localeCompare(b, "fr"));
    });
    return m;
  }, [chars]);
  const inUse = (k: Col) => used[k].filter((v) => chars.some((c) => norm(val(c, k)) === norm(v)));

  const shown = useMemo(() => {
    const words = norm(q).split(/\s+/).filter(Boolean);
    let xs = chars.filter((c) => {
      for (const k of FILTERS) if (f[k] && norm(val(c, k)) !== norm(f[k]!)) return false;
      const hay = norm(COLS.map(({ k }) => val(c, k)).join(" ") + " " + c.notes);
      return words.every((w) => hay.includes(w));
    });
    if (sort.k) {
      const k = sort.k;
      xs = [...xs].sort((a, b) => {
        const A = val(a, k),
          B = val(b, k);
        if (!A !== !B) return A ? -1 : 1; // cases vides en bas
        return A.localeCompare(B, "fr", { sensitivity: "base" }) * sort.dir || a.sort - b.sort;
      });
    }
    return xs;
  }, [chars, q, f, sort]);

  const clickSort = (k: Col) => setSort((s) => (s.k !== k ? { k, dir: 1 } : s.dir === 1 ? { k, dir: -1 } : { k: null, dir: 1 }));
  const filtered = !!q.trim() || FILTERS.some((k) => f[k]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!nw.name.trim() && !nw.firstname.trim()) return;
    if (await onAdd(nw)) {
      setNw({ ...EMPTY, domain: nw.domain, country: nw.country, grp: nw.grp, state: nw.state });
      setTimeout(() => document.querySelector(".scp-npc tbody tr:last-child")?.scrollIntoView({ block: "nearest" }), 30);
    }
  }

  const lists = COLS.filter((c) => c.tag).map(({ k }) => (
    <datalist key={k} id={`scp-dl-${k}`}>
      {used[k].map((v) => (
        <option key={v} value={v} />
      ))}
    </datalist>
  ));

  return (
    <section className="scp-col scp-npccol" aria-label="Personnages du maître du jeu">
      <header>
        <h3>Personnages</h3>
        <span>
          {filtered ? `${shown.length} sur ${chars.length}` : chars.length} personnage{chars.length > 1 ? "s" : ""}
        </span>
      </header>
      <div className="scp-npc-tools">
        <label className="scp-npc-q">
          <Icon id="i-search" />
          <input className="scp-in" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher (nom, description, notes…)" aria-label="Chercher un personnage" />
        </label>
        {FILTERS.map((k) => {
          const opts = inUse(k);
          if (!opts.length) return null;
          return (
            <select key={k} className={"scp-in sm" + (f[k] ? " on" : "")} value={f[k] ?? ""} onChange={(e) => setF({ ...f, [k]: e.target.value || undefined })} aria-label={`Filtrer par ${COLS.find((c) => c.k === k)!.n}`}>
              <option value="">{COLS.find((c) => c.k === k)!.n} : tous</option>
              {opts.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          );
        })}
        {filtered && (
          <button type="button" className="btn g sm" onClick={() => (setQ(""), setF({}))}>
            Tout afficher
          </button>
        )}
      </div>
      {lists}
      <div className="scp-npc-wrap">
        <table className="scp-npc">
          <thead>
            <tr>
              {COLS.map(({ k, n }) => (
                <th key={k} className={`c-${k}`} aria-sort={sort.k === k ? (sort.dir === 1 ? "ascending" : "descending") : undefined}>
                  <button type="button" onClick={() => clickSort(k)} title={`Trier par ${n}`}>
                    {n}
                    <i aria-hidden="true">{sort.k === k ? (sort.dir === 1 ? "▲" : "▼") : "⇅"}</i>
                  </button>
                </th>
              ))}
              <th className="c-act">
                <span className="sr">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {shown.map((c) => {
              const isEdit = edit === c.id,
                isOpen = open.has(c.id) && !!c.notes;
              return (
                <Fragment key={c.id}>
                  <tr className={(c.dead ? "dead" : "") + (isEdit ? " editing" : "")}>
                    {COLS.map(({ k, n, tag }) => (
                      <td key={k} className={`c-${k}`}>
                        {isEdit ? (
                          k === "role" ? (
                            <textarea className="scp-in" rows={2} value={val(c, k)} aria-label={n} onChange={(e) => onPatch(c.id, { [k]: e.target.value }, 600)} />
                          ) : (
                            <input
                              className="scp-in"
                              value={val(c, k)}
                              aria-label={n}
                              list={tag ? `scp-dl-${k}` : undefined}
                              autoFocus={k === "domain"}
                              onChange={(e) => onPatch(c.id, { [k]: e.target.value }, 600)}
                              onBlur={(e) => k === "name" && !e.target.value.trim() && !c.firstname?.trim() && onPatch(c.id, { name: "Sans nom" })}
                            />
                          )
                        ) : tag ? (
                          <Tag v={val(c, k)} />
                        ) : k === "role" ? (
                          <button type="button" className="scp-npc-desc" aria-expanded={c.notes ? isOpen : undefined} disabled={!c.notes} onClick={() => setOpen((s) => (s.has(c.id) ? s.delete(c.id) : s.add(c.id), new Set(s)))}>
                            {val(c, k) || <span className="muted">—</span>}
                            {c.notes && <em title="Ce personnage a des notes"> ✎</em>}
                          </button>
                        ) : (
                          <span className={k === "name" ? "scp-npc-name" : ""}>
                            {k === "name" && c.dead ? "✝ " : ""}
                            {val(c, k) || "—"}
                          </span>
                        )}
                      </td>
                    ))}
                    <td className="c-act">
                      <button type="button" className="scp-pen" aria-label={isEdit ? "Terminer" : `Modifier ${c.name}`} onClick={() => setEdit(isEdit ? null : c.id)} disabled={disabled}>
                        <Icon id={isEdit ? "i-check" : "i-edit"} />
                      </button>
                    </td>
                  </tr>
                  {isEdit && (
                    <tr className="scp-npc-more">
                      <td colSpan={COLS.length + 1}>
                        <textarea className="scp-in" rows={2} value={c.notes} placeholder="Notes : apparence, voix, ce qu'il sait…" aria-label="Notes" onChange={(e) => onPatch(c.id, { notes: e.target.value }, 600)} />
                        <div className="scp-row">
                          <label className="scp-chk">
                            <input type="checkbox" checked={c.dead} onChange={(e) => onPatch(c.id, { dead: e.target.checked })} />
                            Mort
                          </label>
                          <DeleteButton onConfirm={() => (onRemove(c), setEdit(null))} />
                          <button type="button" className="btn p sm" onClick={() => setEdit(null)}>
                            Terminé
                          </button>
                        </div>
                      </td>
                    </tr>
                  )}
                  {!isEdit && isOpen && (
                    <tr className="scp-npc-more">
                      <td colSpan={COLS.length + 1}>
                        <p>{c.notes}</p>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
            {!chars.length && (
              <tr>
                <td colSpan={COLS.length + 1} className="scp-empty">
                  Aucun personnage. Ajoutez le premier ci-dessous.
                </td>
              </tr>
            )}
            {chars.length > 0 && !shown.length && (
              <tr>
                <td colSpan={COLS.length + 1} className="scp-empty">
                  Aucun personnage ne correspond.
                </td>
              </tr>
            )}
          </tbody>
          <tfoot>
            <tr>
              {COLS.map(({ k, n, tag }) => (
                <td key={k} className={`c-${k}`}>
                  <input
                    form="scp-npc-add"
                    className="scp-in"
                    value={nw[k]}
                    list={tag ? `scp-dl-${k}` : undefined}
                    placeholder={n}
                    aria-label={`Nouveau personnage : ${n}`}
                    disabled={disabled}
                    onChange={(e) => setNw({ ...nw, [k]: e.target.value })}
                  />
                </td>
              ))}
              <td className="c-act">
                <button form="scp-npc-add" className="btn p sm" type="submit" disabled={disabled || (!nw.name.trim() && !nw.firstname.trim())} aria-label="Ajouter le personnage">
                  <Icon id="i-plus" />
                </button>
              </td>
            </tr>
          </tfoot>
        </table>
        <form id="scp-npc-add" onSubmit={add} />
      </div>
    </section>
  );
}
