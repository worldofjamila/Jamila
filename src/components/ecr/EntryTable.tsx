"use client";
/* Mode « En jeu » d'un scénario : tableau d'une liste du répertoire (personnages du MJ, objets ou lieux). */
import { Fragment, useMemo, useState } from "react";
import { Icon } from "@/components/icons";
import { Tag } from "@/components/ecr/Tag";
import { entryName, knownValues, LISTS, matches, norm, type Col, type Entry, type EntryValues, type ListKind } from "@/lib/repertoire";

const val = (c: Entry, k: Col) => c[k] ?? "";
type NewEntry = Partial<Record<Col, string>>;

type Props = {
  kind: ListKind;
  entries: Entry[];
  disabled: boolean;
  onPatch: (id: string, v: EntryValues, delay?: number) => void;
  onAdd: (v: NewEntry) => Promise<boolean>;
  onRemove: (c: Entry) => void;
  DeleteButton: (p: { onConfirm: () => void }) => React.ReactNode;
};

export function EntryTable({ kind, entries, disabled, onPatch, onAdd, onRemove, DeleteButton }: Props) {
  const { title, one, fresh, cols: COLS, notesHint } = LISTS[kind];
  const FILTERS = COLS.filter((c) => c.tag).map((c) => c.k);
  const [sort, setSort] = useState<{ k: Col | null; dir: 1 | -1 }>({ k: null, dir: 1 });
  const [q, setQ] = useState("");
  const [f, setF] = useState<Partial<Record<Col, string>>>({});
  const [edit, setEdit] = useState<string | null>(null);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [nw, setNw] = useState<NewEntry>({});

  // Valeurs déjà utilisées (pour les filtres et les suggestions de saisie)
  const used = useMemo(() => Object.fromEntries(LISTS[kind].cols.map((c) => [c.k, knownValues(entries, c)])) as Record<Col, string[]>, [entries, kind]);
  const inUse = (k: Col) => used[k].filter((v) => entries.some((c) => norm(val(c, k)) === norm(v)));

  const shown = useMemo(() => {
    let xs = entries.filter((c) => (Object.keys(f) as Col[]).every((k) => !f[k] || norm(val(c, k)) === norm(f[k]!)) && matches(c, kind, q));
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
  }, [entries, kind, q, f, sort]);

  const clickSort = (k: Col) => setSort((s) => (s.k !== k ? { k, dir: 1 } : s.dir === 1 ? { k, dir: -1 } : { k: null, dir: 1 }));
  const filtered = !!q.trim() || FILTERS.some((k) => f[k]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!nw.name?.trim() && !nw.firstname?.trim()) return;
    if (await onAdd(nw)) {
      setNw(Object.fromEntries(FILTERS.map((k) => [k, nw[k] ?? ""]))); // les étiquettes resservent souvent pour la ligne suivante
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
    <section className="scp-col scp-npccol" aria-label={title}>
      <header>
        <h3>{title}</h3>
        <span>
          {filtered ? `${shown.length} sur ${entries.length}` : entries.length} {one}{entries.length > 1 ? "s" : ""}
        </span>
      </header>
      <div className="scp-npc-tools">
        <label className="scp-npc-q">
          <Icon id="i-search" />
          <input className="scp-in" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher (nom, description, notes…)" aria-label={`Chercher un ${one}`} />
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
        <table className={`scp-npc k-${kind}`}>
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
                    {COLS.map(({ k, n, tag, long }) => (
                      <td key={k} className={`c-${k}`}>
                        {isEdit ? (
                          long ? (
                            <textarea className="scp-in" rows={2} value={val(c, k)} aria-label={n} onChange={(e) => onPatch(c.id, { [k]: e.target.value }, 600)} />
                          ) : (
                            <input
                              className="scp-in"
                              value={val(c, k)}
                              aria-label={n}
                              list={tag ? `scp-dl-${k}` : undefined}
                              autoFocus={k === COLS[0].k}
                              onChange={(e) => onPatch(c.id, { [k]: e.target.value }, 600)}
                              onBlur={(e) => k === "name" && !e.target.value.trim() && !c.firstname?.trim() && onPatch(c.id, { name: "Sans nom" })}
                            />
                          )
                        ) : tag ? (
                          <Tag v={val(c, k)} />
                        ) : long ? (
                          <button type="button" className="scp-npc-desc" aria-expanded={c.notes ? isOpen : undefined} disabled={!c.notes} onClick={() => setOpen((s) => (s.has(c.id) ? s.delete(c.id) : s.add(c.id), new Set(s)))}>
                            {val(c, k) || <span className="muted">—</span>}
                            {c.notes && <em title={`Ce ${one} a des notes`}> ✎</em>}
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
                      <button type="button" className="scp-pen" aria-label={isEdit ? "Terminer" : `Modifier ${entryName(c)}`} onClick={() => setEdit(isEdit ? null : c.id)} disabled={disabled}>
                        <Icon id={isEdit ? "i-check" : "i-edit"} />
                      </button>
                    </td>
                  </tr>
                  {isEdit && (
                    <tr className="scp-npc-more">
                      <td colSpan={COLS.length + 1}>
                        <textarea className="scp-in" rows={2} value={c.notes} placeholder={notesHint} aria-label="Notes" onChange={(e) => onPatch(c.id, { notes: e.target.value }, 600)} />
                        <div className="scp-row">
                          {kind === "perso" && (
                            <label className="scp-chk">
                              <input type="checkbox" checked={!!c.dead} onChange={(e) => onPatch(c.id, { dead: e.target.checked })} />
                              Mort
                            </label>
                          )}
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
            {!entries.length && (
              <tr>
                <td colSpan={COLS.length + 1} className="scp-empty">
                  Aucun {one}. Ajoutez le premier ci-dessous.
                </td>
              </tr>
            )}
            {entries.length > 0 && !shown.length && (
              <tr>
                <td colSpan={COLS.length + 1} className="scp-empty">
                  Aucun {one} ne correspond.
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
                    value={nw[k] ?? ""}
                    list={tag ? `scp-dl-${k}` : undefined}
                    placeholder={n}
                    aria-label={`${fresh} ${one} : ${n}`}
                    disabled={disabled}
                    onChange={(e) => setNw({ ...nw, [k]: e.target.value })}
                  />
                </td>
              ))}
              <td className="c-act">
                <button form="scp-npc-add" className="btn p sm" type="submit" disabled={disabled || (!nw.name?.trim() && !nw.firstname?.trim())} aria-label="Ajouter la ligne">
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
