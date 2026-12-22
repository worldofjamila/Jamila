"use client";
/* Répertoire d'une histoire à côté du texte : listes des personnages, objets et lieux, liens dans le texte et fiche au survol. */
import type { Editor } from "@tiptap/core";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Portrait } from "@/components/ecr/PlayersBoard";
import { Tag } from "@/components/ecr/Tag";
import { linkFiche, selectedText } from "@/components/editor/FicheLink";
import { RefContext } from "@/components/editor/refContext";
import { Icon } from "@/components/icons";
import { Modal } from "@/components/Modal";
import { fsElement } from "@/lib/fullscreen";
import { fullName } from "@/lib/media";
import { entryName, insertEntry, knownValues, LIST_KINDS, LISTS, matches, norm, tableOf, type Entry, type EntryValues, type ListKind, type Lists, type RefKind, type Repertoire } from "@/lib/repertoire";
import { createClient } from "@/lib/supabase/client";
import type { PlayerChar } from "@/lib/types";

type Hover = { kind: RefKind; id: string; el: HTMLElement };

type ProviderProps = {
  lists: Lists;
  players: PlayerChar[];
  register?: (editor: Editor) => () => void;
  onEdit?: (kind: ListKind, e: Entry) => void;
  className?: string;
  children: React.ReactNode;
};

/** Affiche la fiche de tout élément [data-ref][data-id] survolé (ou touché du doigt) à l'intérieur. */
export function RefProvider({ lists, players, register, onEdit, className, children }: ProviderProps) {
  const [hover, setHover] = useState<Hover | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ctx = useMemo(() => ({ register }), [register]);

  const stop = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  const close = useCallback(() => {
    stop();
    setHover(null);
  }, []);
  const closeSoon = () => {
    stop();
    timer.current = setTimeout(() => setHover(null), 180);
  };
  useEffect(() => stop, []);

  const target = (e: React.SyntheticEvent) => (e.target as HTMLElement).closest?.<HTMLElement>("[data-ref][data-id]") ?? null;
  const show = (el: HTMLElement) => setHover({ kind: el.dataset.ref as RefKind, id: el.dataset.id!, el });

  return (
    <RefContext.Provider value={ctx}>
      <div
        className={className}
        onPointerOver={(e) => {
          const el = target(e);
          if (!el || e.pointerType === "touch" || e.buttons) return;
          stop();
          timer.current = setTimeout(() => show(el), 120);
        }}
        onPointerOut={(e) => target(e) && e.pointerType !== "touch" && closeSoon()}
        onClick={(e) => {
          const el = target(e);
          // Dans le texte, toucher un lien ouvre sa fiche (tablette) ; dans la liste, le clic sert à écrire le lien.
          if (!el?.classList.contains("fx-ref")) return;
          stop();
          show(el);
        }}
      >
        {children}
      </div>
      {hover && <RefCard hover={hover} lists={lists} players={players} onEdit={onEdit} onClose={close} onEnter={stop} onLeave={closeSoon} />}
    </RefContext.Provider>
  );
}

type CardProps = Pick<ProviderProps, "lists" | "players" | "onEdit"> & { hover: Hover; onClose: () => void; onEnter: () => void; onLeave: () => void };

function RefCard({ hover, lists, players, onEdit, onClose, onEnter, onLeave }: CardProps) {
  const ref = useRef<HTMLDivElement>(null);
  const { kind, id, el: anchor } = hover;

  // Sous le mot, ou au-dessus s'il n'y a pas la place ; à gauche d'une ligne du répertoire, pour ne pas cacher la liste.
  const place = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const gap = 8,
      rect = anchor.getClientRects()[0];
    if (!rect || rect.bottom < 0 || rect.top > window.innerHeight) return onClose();
    if (!anchor.classList.contains("fx-ref") && rect.left > el.offsetWidth + gap * 3) {
      el.style.maxHeight = `${Math.min(460, window.innerHeight - gap * 2)}px`;
      el.style.left = `${rect.left - el.offsetWidth - gap * 2}px`;
      el.style.top = `${Math.max(gap, Math.min(rect.top, window.innerHeight - el.offsetHeight - gap))}px`;
      return;
    }
    const below = window.innerHeight - rect.bottom - gap * 2,
      above = rect.top - gap * 2;
    const up = el.scrollHeight > below && above > below;
    el.style.maxHeight = `${Math.max(120, Math.min(460, up ? above : below))}px`;
    el.style.left = `${Math.max(gap, Math.min(rect.left, window.innerWidth - el.offsetWidth - gap))}px`;
    el.style.top = `${up ? rect.top - gap - el.offsetHeight : rect.bottom + gap}px`;
  }, [anchor, onClose]);
  useLayoutEffect(place);

  useEffect(() => {
    const outside = (e: Event) => !ref.current?.contains(e.target as Node) && onClose();
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopImmediatePropagation(); // ne quitte pas le mode jeu en même temps
      onClose();
    };
    document.addEventListener("scroll", place, true);
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("keydown", esc, true);
    return () => {
      document.removeEventListener("scroll", place, true);
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("keydown", esc, true);
    };
  }, [onClose, place]);

  const pj = kind === "pj" ? players.find((p) => p.c.id === id) : undefined;
  const entry = kind !== "pj" ? lists[kind]?.find((x) => x.id === id) : undefined;
  return createPortal(
    <div className="ref-card" ref={ref} role="tooltip" onPointerEnter={onEnter} onPointerLeave={(e) => e.pointerType !== "touch" && onLeave()}>
      {pj ? <PlayerInfo p={pj} /> : entry && kind !== "pj" ? <EntryInfo kind={kind} e={entry} /> : <p className="ref-none">Cette fiche n&apos;existe plus dans le répertoire de cette histoire.</p>}
      {entry && kind !== "pj" && onEdit && (
        <button type="button" className="btn sm" onClick={() => (onClose(), onEdit(kind, entry))}>
          <Icon id="i-edit" />
          Modifier
        </button>
      )}
      {pj && (
        <a className="btn sm" href={`/personnages/${pj.c.id}`} target="_blank" rel="noreferrer">
          <Icon id="i-doc" />
          Fiche complète
        </a>
      )}
    </div>,
    // En plein écran, seul le contenu de l'élément plein écran est visible.
    fsElement() ?? document.body,
  );
}

function EntryInfo({ kind, e }: { kind: ListKind; e: Entry }) {
  const { cols, one } = LISTS[kind];
  const tags = cols.filter((c) => c.tag && e[c.k]);
  const long = cols.find((c) => c.long && e[c.k]);
  const lines = cols.filter((c) => !c.tag && !c.long && c.k !== "name" && c.k !== "firstname" && e[c.k]);
  return (
    <>
      <small>{one}</small>
      <h4>
        {e.dead ? "✝ " : ""}
        {entryName(e)}
      </h4>
      {tags.length > 0 && (
        <dl className="ref-tags">
          {tags.map((c) => (
            <div key={c.k}>
              <dt>{c.n}</dt>
              <dd>
                <Tag v={e[c.k]!} />
              </dd>
            </div>
          ))}
        </dl>
      )}
      {lines.map((c) => (
        <p key={c.k}>
          <b>{c.n} :</b> {e[c.k]}
        </p>
      ))}
      {long && <p>{e[long.k]}</p>}
      {e.notes && <p className="ref-notes">{e.notes}</p>}
      {!tags.length && !lines.length && !long && !e.notes && <p className="ref-none">Aucune information pour l&apos;instant.</p>}
    </>
  );
}

function PlayerInfo({ p: { c, player } }: { p: PlayerChar }) {
  const ident = [c.birth && `Naissance : ${c.birth}`, c.sex, c.magic && `Magie : ${c.magic}`, c.religion && `Religion : ${c.religion}`].filter(Boolean);
  const ills = [...c.maladies, ...c.maledictions];
  return (
    <>
      <div className="ref-pj">
        <Portrait c={c} cls="scp-pj-port" />
        <div>
          <small>Joueur{player ? ` · ${player}` : ""}</small>
          <h4>
            {c.dead ? "✝ " : ""}
            {fullName(c)}
          </h4>
          {c.title && <p>{c.title}</p>}
        </div>
      </div>
      <p>
        <b>PV :</b> {c.hp_cur}/{c.hp_max} · <b>Mana :</b> {c.mana_cur}/{c.mana_max}
      </p>
      {ident.length > 0 && <p>{ident.join(" · ")}</p>}
      {ills.length > 0 && (
        <p>
          <b>Maux :</b> {ills.join(", ")}
        </p>
      )}
    </>
  );
}

type LayoutProps = { storyId: string; rep: Repertoire; onLists: (f: (l: Lists) => Lists) => void; children: React.ReactNode };
type Edit = { kind: ListKind; entry: Entry | null; start: EntryValues; link: boolean };

/** Éditeur de texte (children) avec le répertoire à sa droite. */
export function RepertoireLayout({ storyId, rep, onLists, children }: LayoutProps) {
  const { lists, players, missing, missingCols, missingThings } = rep;
  const [kind, setKind] = useState<ListKind>("perso");
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState<Edit | null>(null);
  const editor = useRef<Editor | null>(null);
  const placed = useRef(false); // le curseur a-t-il déjà été placé dans ce texte ?

  const register = useCallback((ed: Editor) => {
    editor.current = ed;
    placed.current = false;
    const onFocus = () => void (placed.current = true);
    ed.on("focus", onFocus);
    return () => {
      ed.off("focus", onFocus);
      if (editor.current === ed) editor.current = null;
    };
  }, []);

  function link(k: RefKind, id: string, name: string) {
    const ed = editor.current;
    if (!ed) return;
    if (!placed.current) ed.commands.setTextSelection(ed.state.doc.content.size - 1);
    linkFiche(ed, k, id, name);
  }
  function openNew() {
    const text = editor.current && placed.current ? selectedText(editor.current).slice(0, 80) : "";
    const cut = kind === "perso" ? text.indexOf(" ") : -1;
    setEdit({ kind, entry: null, start: cut > 0 ? { firstname: text.slice(0, cut), name: text.slice(cut + 1) } : { name: text }, link: !!text });
  }
  function saved(k: ListKind, e: Entry) {
    const isNew = !edit?.entry;
    onLists((ls) => ({ ...ls, [k]: isNew ? [...ls[k], e] : ls[k].map((x) => (x.id === e.id ? e : x)) }));
    if (isNew && edit?.link) link(k, e.id, entryName(e));
    setEdit(null);
  }

  const def = LISTS[kind];
  const off = kind === "perso" ? missing : missingThings;
  const shown = lists[kind].filter((e) => matches(e, kind, q));
  const pjs = kind === "perso" ? players.filter((p) => norm([fullName(p.c), p.c.title, p.player].join(" ")).includes(norm(q))) : [];

  return (
    <RefProvider lists={lists} players={players} register={register} onEdit={(k, entry) => setEdit({ kind: k, entry, start: entry, link: false })} className="rep-lay">
      <div className="rep-text">{children}</div>
      <aside className="rep" aria-label="Répertoire">
        <div className="rep-tabs" role="tablist" aria-label="Répertoire">
          {LIST_KINDS.map((k) => (
            <button key={k} type="button" role="tab" aria-selected={k === kind} className={k === kind ? "on" : ""} onMouseDown={(e) => e.preventDefault()} onClick={() => (setKind(k), setQ(""))}>
              {LISTS[k].title}
            </button>
          ))}
        </div>
        {off ? (
          <p className="rep-off">Le script SQL « {kind === "perso" ? "scénario en jeu" : "objets et lieux"} » n&apos;a pas encore été lancé dans Supabase.</p>
        ) : (
          <div className="rep-tools">
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher…" aria-label={`Chercher un ${def.one}`} />
            <button type="button" className="btn sm" onMouseDown={(e) => e.preventDefault()} onClick={openNew} title={`${def.fresh} ${def.one}`} aria-label={`${def.fresh} ${def.one}`}>
              <Icon id="i-plus" />
            </button>
          </div>
        )}
        <ul className="rep-list">
          {pjs.length > 0 && <li className="rep-h">Joueurs</li>}
          {pjs.map(({ c, player }) => (
            <Row key={c.id} kind="pj" id={c.id} name={fullName(c)} sub={c.title || player} dead={c.dead} onLink={link} />
          ))}
          {pjs.length > 0 && shown.length > 0 && <li className="rep-h">Personnages du MJ</li>}
          {shown.map((e) => (
            <Row key={e.id} kind={kind} id={e.id} name={entryName(e)} sub={e.role || e.description || ""} dead={e.dead} onLink={link} onEdit={() => setEdit({ kind, entry: e, start: e, link: false })} />
          ))}
          {!shown.length && !pjs.length && !off && <li className="rep-empty">{q.trim() ? `Aucun ${def.one} ne correspond.` : `Aucun ${def.one}. Ajoutez le premier avec +.`}</li>}
        </ul>
        <p className="rep-tip">Cliquez sur un nom pour l&apos;écrire à l&apos;endroit du curseur, ou sélectionnez d&apos;abord un mot du texte pour le relier.</p>
      </aside>
      {edit && (
        <EntryForm
          {...edit}
          storyId={storyId}
          list={lists[edit.kind]}
          missingCols={missingCols}
          onClose={() => setEdit(null)}
          onSaved={(e) => saved(edit.kind, e)}
          onRemoved={(id) => {
            onLists((ls) => ({ ...ls, [edit.kind]: ls[edit.kind].filter((x) => x.id !== id) }));
            setEdit(null);
          }}
        />
      )}
    </RefProvider>
  );
}

type RowProps = { kind: RefKind; id: string; name: string; sub: string; dead?: boolean; onLink: (k: RefKind, id: string, name: string) => void; onEdit?: () => void };

function Row({ kind, id, name, sub, dead, onLink, onEdit }: RowProps) {
  return (
    <li>
      {/* mousedown neutralisé : le curseur et la sélection restent dans le texte */}
      <button type="button" className="rep-item" data-ref={kind} data-id={id} onMouseDown={(e) => e.preventDefault()} onClick={() => onLink(kind, id, name)}>
        <b>
          {dead ? "✝ " : ""}
          {name}
        </b>
        {sub && <small>{sub}</small>}
      </button>
      {onEdit && (
        <button type="button" className="rep-pen" aria-label={`Modifier ${name}`} title="Modifier" onClick={onEdit}>
          <Icon id="i-edit" />
        </button>
      )}
    </li>
  );
}

type FormProps = Edit & { storyId: string; list: Entry[]; missingCols: boolean; onClose: () => void; onSaved: (e: Entry) => void; onRemoved: (id: string) => void };

function EntryForm({ kind, entry, start, storyId, list, missingCols, onClose, onSaved, onRemoved }: FormProps) {
  const def = LISTS[kind];
  // Colonnes pas encore créées dans Supabase : on ne les propose pas, elles ne pourraient pas être enregistrées.
  const cols = kind === "perso" && missingCols ? def.cols.filter((c) => c.k === "name" || c.k === "role") : def.cols;
  const [v, setV] = useState<EntryValues>(() => ({ ...Object.fromEntries(cols.map((c) => [c.k, start[c.k] ?? ""])), notes: start.notes ?? "", ...(kind === "perso" ? { dead: !!start.dead } : {}) }));
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const supabase = createClient();

  async function save(ev: React.FormEvent) {
    ev.preventDefault();
    if (!v.name?.trim() && !v.firstname?.trim()) return setErr("Donnez au moins un nom.");
    setBusy(true);
    if (entry) {
      const row = { ...v, name: v.name?.trim() || "Sans nom" };
      const { error } = await supabase.from(tableOf(kind)).update(row).eq("id", entry.id);
      setBusy(false);
      return error ? setErr(error.message) : onSaved({ ...entry, ...row });
    }
    const { entry: created, error } = await insertEntry(supabase, storyId, kind, v, list, missingCols);
    setBusy(false);
    if (created) onSaved(created);
    else setErr(error?.message ?? "Non enregistré.");
  }
  async function remove() {
    if (!entry || !confirm(`Supprimer « ${entryName(entry)} » ? Les liens déjà écrits dans le texte n'afficheront plus de fiche.`)) return;
    const { error } = await supabase.from(tableOf(kind)).delete().eq("id", entry.id);
    if (error) setErr(error.message);
    else onRemoved(entry.id);
  }

  return createPortal(
    <Modal title={entry ? entryName(entry) : `${def.fresh} ${def.one}`} onClose={onClose}>
      <form onSubmit={save} className="rep-form">
        {cols.map((c, i) => (
          <label key={c.k} className={"field" + (c.long ? " wide" : "")}>
            {c.n}
            {c.long ? (
              <textarea value={v[c.k] ?? ""} onChange={(e) => setV({ ...v, [c.k]: e.target.value })} />
            ) : (
              <input value={v[c.k] ?? ""} list={c.tag ? `rep-dl-${c.k}` : undefined} autoFocus={i === 0} onChange={(e) => setV({ ...v, [c.k]: e.target.value })} />
            )}
            {c.tag && (
              <datalist id={`rep-dl-${c.k}`}>
                {knownValues(list, c).map((x) => (
                  <option key={x} value={x} />
                ))}
              </datalist>
            )}
          </label>
        ))}
        <label className="field wide">
          Notes
          <textarea value={v.notes ?? ""} placeholder={def.notesHint.replace("Notes : ", "")} onChange={(e) => setV({ ...v, notes: e.target.value })} />
        </label>
        {kind === "perso" && (
          <label className="rep-chk wide">
            <input type="checkbox" checked={!!v.dead} onChange={(e) => setV({ ...v, dead: e.target.checked })} />
            Mort
          </label>
        )}
        {err && <p className="err wide">{err}</p>}
        <div className="acts wide">
          <button className="btn p" disabled={busy}>
            {entry ? "Enregistrer" : "Ajouter"}
          </button>
          {entry && (
            <button type="button" className="btn g" style={{ color: "#8a1f1f", marginLeft: "auto" }} onClick={remove}>
              Supprimer
            </button>
          )}
        </div>
      </form>
    </Modal>,
    document.body,
  );
}
