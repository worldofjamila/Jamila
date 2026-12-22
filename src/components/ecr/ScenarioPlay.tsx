"use client";
/* Mode « En jeu » d'un scénario : plein écran, piste des événements et liste des personnages. */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "@/components/icons";
import { RichText } from "@/components/RichText";
import { closeOnFsExit, enterFs, exitFs, fsElement, fsSupported, onFsChange } from "@/lib/fullscreen";
import { createClient } from "@/lib/supabase/client";
import { EntryTable } from "@/components/ecr/EntryTable";
import { RefProvider } from "@/components/ecr/Repertoire";
import { MapGallery } from "@/components/enc/MapGallery";
import { PlayImages } from "@/components/ecr/PlayImages";
import { PlayNotes } from "@/components/ecr/PlayNotes";
import { PlayersBoard, PlayerSheet } from "@/components/ecr/PlayersBoard";
import { insertEntry, LIST_KINDS, LISTS, tableOf, type Entry, type EntryValues, type ListKind, type Lists, type Repertoire } from "@/lib/repertoire";
import type { Character, CharacterPrivate, PlayerChar, ScenarioEvent, ScriptNode, Story } from "@/lib/types";

type Props = {
  story: Story;
  nodes: ScriptNode[];
  events: ScenarioEvent[];
  rep: Repertoire;
  onClose: (changed: { events: ScenarioEvent[]; lists: Lists; players: PlayerChar[]; current: string | null }) => void;
};
const isTyping = (t: EventTarget | null) => t instanceof HTMLElement && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT");

export function ScenarioPlay({ story, nodes, events: evInit, rep, onClose }: Props) {
  const { missing, missingCols, missingThings } = rep;
  const ref = useRef<HTMLDivElement>(null);
  const [events, setEvents] = useState(() => [...evInit].sort((a, b) => a.sort - b.sort));
  const [lists, setLists] = useState(rep.lists);
  const [editEv, setEditEv] = useState<string | null>(null);
  const [pjs, setPjs] = useState(rep.players);
  const [sheet, setSheet] = useState<string | null>(null);
  const [tab, setTab] = useState<"jeu" | ListKind | "notes" | "cartes" | "images">("jeu");
  const [note, setNote] = useState<string | null>(null); // page de notes ouverte, gardée quand on change d'onglet
  const [err, setErr] = useState(
    missing
      ? "Le script SQL « scénario en jeu » n'a pas encore été lancé dans Supabase : rien ne peut être enregistré."
      : missingCols
        ? "Le script SQL « PNJ tableau » n'a pas encore été lancé dans Supabase : les colonnes Domaine, Pays, Prénom, Groupe et État ne seront pas enregistrées."
        : missingThings
          ? "Le script SQL « objets et lieux » n'a pas encore été lancé dans Supabase : les objets et les lieux ne peuvent pas être enregistrés."
          : "",
  );
  const [nev, setNev] = useState({ title: "", detail: "" });
  const [current, setCurrent] = useState<string | null>(story.current_node_id ?? null);
  const [read, setRead] = useState(false);
  const [fs, setFs] = useState(true);
  const [canFs] = useState(fsSupported); // monté seulement côté navigateur (après un clic)
  const supabase = createClient();

  // Script à plat, dans l'ordre de lecture (acte, scène, sous-scène…)
  const order = useMemo(() => {
    const kids = new Map<string | null, ScriptNode[]>();
    nodes.forEach((n) => kids.set(n.parent_id, [...(kids.get(n.parent_id) ?? []), n]));
    kids.forEach((v) => v.sort((a, b) => a.sort - b.sort));
    const out: { n: ScriptNode; depth: number }[] = [];
    const walk = (p: string | null, depth: number) => (kids.get(p) ?? []).forEach((n) => (out.push({ n, depth }), walk(n.id, depth + 1)));
    walk(null, 0);
    return out;
  }, [nodes]);
  const curIdx = order.findIndex((x) => x.n.id === current);
  const path: ScriptNode[] = [];
  for (let n: ScriptNode | undefined = order[curIdx]?.n; n; n = nodes.find((x) => x.id === n!.parent_id)) path.unshift(n);
  function goTo(id: string | null) {
    setCurrent(id);
    supabase
      .from("stories")
      .update({ current_node_id: id })
      .eq("id", story.id)
      .then(({ error }) => report(error));
  }

  // Enregistrements différés (texte tapé), exécutés tout de suite à la fermeture.
  const timers = useRef(new Map<string, { t: ReturnType<typeof setTimeout>; run: () => void }>());
  const later = (key: string, run: () => void, delay = 500) => {
    const m = timers.current;
    if (m.has(key)) clearTimeout(m.get(key)!.t);
    m.set(key, { t: setTimeout(() => (m.delete(key), run()), delay), run });
  };
  const latest = useRef({ events, lists, pjs, current, onClose });
  useLayoutEffect(() => {
    latest.current = { events, lists, pjs, current, onClose };
  });
  const done = () => latest.current.onClose({ events: latest.current.events, lists: latest.current.lists, players: latest.current.pjs, current: latest.current.current });

  useEffect(() => {
    const m = timers.current;
    document.documentElement.classList.add("fxp-lock");
    enterFs(ref.current);
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (isTyping(e.target)) return (e.target as HTMLElement).blur();
      done();
    };
    const offFs = onFsChange(() => {
      const on = !!fsElement();
      setFs(on);
      if (!on && closeOnFsExit()) done();
    });
    document.addEventListener("keydown", esc);
    return () => {
      m.forEach((x) => (clearTimeout(x.t), x.run()));
      m.clear();
      document.documentElement.classList.remove("fxp-lock");
      document.removeEventListener("keydown", esc);
      offFs();
      exitFs();
    };
  }, []);

  const report = (error: { message: string } | null) => setErr(error ? "Non enregistré : " + error.message : "");

  /* ---------- Événements ---------- */
  async function addEvent(e: React.FormEvent) {
    e.preventDefault();
    const title = nev.title.trim();
    if (!title) return;
    const sort = events.length ? Math.max(...events.map((x) => x.sort)) + 1 : 0;
    const { data, error } = await supabase.from("scenario_events").insert({ story_id: story.id, title, detail: nev.detail.trim(), sort }).select().single();
    report(error);
    if (error) return;
    setEvents((v) => [...v, data as ScenarioEvent]);
    setNev({ title: "", detail: "" });
    setTimeout(() => ref.current?.querySelector(".scp-evs li:last-child")?.scrollIntoView({ block: "nearest" }), 30);
  }
  function patchEvent(id: string, v: Partial<ScenarioEvent>, delay = 0) {
    setEvents((xs) => xs.map((x) => (x.id === id ? { ...x, ...v } : x)));
    const run = async () => report((await supabase.from("scenario_events").update(v).eq("id", id)).error);
    if (delay) later(`ev:${id}:${Object.keys(v).join()}`, run, delay);
    else run();
  }
  async function removeEvent(ev: ScenarioEvent) {
    const { error } = await supabase.from("scenario_events").delete().eq("id", ev.id);
    report(error);
    if (!error) setEvents((xs) => xs.filter((x) => x.id !== ev.id));
    setEditEv(null);
  }
  function moveEvent(id: string, d: -1 | 1) {
    const i = events.findIndex((x) => x.id === id),
      j = i + d;
    if (j < 0 || j >= events.length) return;
    const order = [...events];
    [order[i], order[j]] = [order[j], order[i]];
    setEvents(order.map((x, k) => ({ ...x, sort: k })));
    order.forEach((x, k) => x.sort !== k && supabase.from("scenario_events").update({ sort: k }).eq("id", x.id).then(({ error }) => report(error)));
  }
  const doneCount = events.filter((x) => x.done).length;

  /* ---------- Personnages des joueurs ---------- */
  // Les joueurs modifient leur fiche pendant la partie : relecture régulière, sauf pour une fiche en cours d'enregistrement ici.
  const pending = (id: string) => [...timers.current.keys()].some((k) => k.startsWith(`pj:${id}:`) || k.startsWith(`pp:${id}:`));
  async function refreshPlayers() {
    const ids = latest.current.pjs.map((p) => p.c.id);
    if (!ids.length) return;
    const [{ data: cs }, { data: ps }] = await Promise.all([
      supabase.from("characters").select("*").in("id", ids),
      supabase.from("character_private").select("*").in("character_id", ids),
    ]);
    if (!cs) return;
    setPjs((xs) =>
      xs.map((p) => {
        if (pending(p.c.id)) return p;
        const c = (cs as Character[]).find((x) => x.id === p.c.id);
        const priv = ((ps ?? []) as CharacterPrivate[]).find((x) => x.character_id === p.c.id);
        return { ...p, c: c ?? p.c, priv: priv ?? p.priv };
      }),
    );
  }
  useEffect(() => {
    const t = setInterval(refreshPlayers, 20000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const openSheet = sheet ? pjs.find((p) => p.c.id === sheet) : undefined;
  const closeSheet = useCallback(() => setSheet(null), []);
  useEffect(() => {
    if (sheet) refreshPlayers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sheet]);
  function patchPj(id: string, v: Partial<Character>) {
    setPjs((xs) => xs.map((p) => (p.c.id === id ? { ...p, c: { ...p.c, ...v } } : p)));
    later(`pj:${id}:${Object.keys(v).join()}`, async () => report((await supabase.from("characters").update(v).eq("id", id)).error), 500);
  }
  function patchPriv(id: string, v: Partial<CharacterPrivate>) {
    setPjs((xs) => xs.map((p) => (p.c.id === id && p.priv ? { ...p, priv: { ...p.priv, ...v } } : p)));
    later(`pp:${id}:${Object.keys(v).join()}`, async () => report((await supabase.from("character_private").update(v).eq("character_id", id)).error), 500);
  }

  /* ---------- Répertoire : personnages du MJ, objets et lieux ---------- */
  async function addEntry(kind: ListKind, v: EntryValues) {
    const { entry, error } = await insertEntry(supabase, story.id, kind, v, lists[kind], missingCols);
    report(error);
    if (!entry) return false;
    setLists((ls) => ({ ...ls, [kind]: [...ls[kind], entry] }));
    return true;
  }
  function patchEntry(kind: ListKind, id: string, v: EntryValues, delay = 0) {
    setLists((ls) => ({ ...ls, [kind]: ls[kind].map((x) => (x.id === id ? { ...x, ...v } : x)) }));
    const run = async () => report((await supabase.from(tableOf(kind)).update(v).eq("id", id)).error);
    if (delay) later(`${kind}:${id}:${Object.keys(v).join()}`, run, delay);
    else run();
  }
  async function removeEntry(kind: ListKind, c: Entry) {
    const { error } = await supabase.from(tableOf(kind)).delete().eq("id", c.id);
    report(error);
    if (!error) setLists((ls) => ({ ...ls, [kind]: ls[kind].filter((x) => x.id !== c.id) }));
  }

  return createPortal(
    <div className={"scp " + (tab === "jeu" ? "jeu" : tab === "notes" || tab === "cartes" || tab === "images" ? "cartes" : "pnj")} ref={ref} role="dialog" aria-modal="true" aria-label={`En jeu : ${story.title}`}>
      <div className="fxp-top scp-top">
        <div>
          <small>En jeu · Scénario</small>
          <h2>{story.title}</h2>
        </div>
        <div className="scp-tabs" role="tablist" aria-label="Pages du mode jeu">
          <button type="button" role="tab" aria-selected={tab === "jeu"} className={tab === "jeu" ? "on" : ""} onClick={() => setTab("jeu")}>
            <Icon id="i-dice" />
            <span>Table de jeu</span>
          </button>
          {LIST_KINDS.map((k) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>
              <Icon id={LISTS[k].icon} />
              <span>{LISTS[k].title}</span>
              <em>{lists[k].length}</em>
            </button>
          ))}
          <button type="button" role="tab" aria-selected={tab === "notes"} className={tab === "notes" ? "on" : ""} onClick={() => setTab("notes")}>
            <Icon id="i-doc" />
            <span>Notes illustrées</span>
          </button>
          <button type="button" role="tab" aria-selected={tab === "cartes"} className={tab === "cartes" ? "on" : ""} onClick={() => setTab("cartes")}>
            <Icon id="i-map" />
            <span>Cartes</span>
          </button>
          <button type="button" role="tab" aria-selected={tab === "images"} className={tab === "images" ? "on" : ""} onClick={() => setTab("images")}>
            <Icon id="i-img" />
            <span>Images</span>
          </button>
        </div>
        <div className="fxp-acts">
          {!fs && canFs && (
            <button type="button" className="btn fxp-fsbtn" onClick={() => enterFs(ref.current)} title="Repasser en plein écran">
              <Icon id="i-expand" />
              <span>Plein écran</span>
            </button>
          )}
          <button type="button" className="btn" onClick={done}>
            <Icon id="i-x" />
            <span>Quitter le mode jeu</span>
          </button>
        </div>
      </div>
      {err && <p className="scp-err">{err}</p>}

      {/* Suivi du scénario : acte et scène en cours */}
      {tab === "jeu" && (<section className="scp-story" aria-label="Où en est le scénario">
        <div className="scp-where">
          {path.length ? (
            path.map((n, i) => (
              <div key={n.id} className={"scp-lvl" + (i === path.length - 1 ? " cur" : "")}>
                <small>{i === 0 ? "Acte" : i === 1 ? "Scène" : "Sous-scène"}</small>
                <b>{n.title}</b>
              </div>
            ))
          ) : (
            <p className="scp-none">{order.length ? "Choisissez la scène en cours." : "Le script de cette histoire est vide."}</p>
          )}
        </div>
        {order.length > 0 && (
          <div className="scp-nav">
            <button type="button" className="btn" disabled={curIdx <= 0} onClick={() => goTo(order[curIdx - 1].n.id)} aria-label="Scène précédente">
              ‹<span> Précédente</span>
            </button>
            <select className="scp-in sm scp-jump" value={current ?? ""} onChange={(e) => goTo(e.target.value || null)} aria-label="Aller à la scène">
              <option value="">—</option>
              {order.map(({ n, depth }) => (
                <option key={n.id} value={n.id}>
                  {"\u00a0\u00a0\u00a0".repeat(depth) + n.title}
                </option>
              ))}
            </select>
            <button type="button" className="btn p" disabled={curIdx >= order.length - 1} onClick={() => goTo(order[curIdx + 1].n.id)} aria-label="Scène suivante">
              <span>Suivante </span>›
            </button>
            {curIdx >= 0 && (
              <button type="button" className="btn g" aria-expanded={read} onClick={() => setRead(!read)}>
                <Icon id="i-doc" />
                <span>{read ? "Masquer le texte" : "Lire la scène"}</span>
              </button>
            )}
          </div>
        )}
        {read && curIdx >= 0 && (
          <div className="scp-text">
            {order[curIdx].n.content ? (
              <RefProvider lists={lists} players={pjs}>
                <RichText key={order[curIdx].n.id} value={order[curIdx].n.content} />
              </RefProvider>
            ) : <p className="scp-none">Cette scène n&apos;a pas encore de texte.</p>}
          </div>
        )}
      </section>)}

      {/* Piste des événements */}
      {tab === "jeu" && (<section className="scp-col scp-evcol" aria-label="Événements">
        <header>
          <h3>Événements</h3>
          <span>
            {doneCount} / {events.length} survenu{doneCount > 1 ? "s" : ""}
          </span>
        </header>
        <ul className="scp-evs">
          {events.map((ev, i) => (
            <li key={ev.id} className={"scp-ev" + (ev.done ? " done" : "")}>
              <button
                type="button"
                className="scp-dot"
                aria-pressed={ev.done}
                title={ev.done ? "Marquer comme à venir" : "Marquer comme survenu"}
                aria-label={ev.done ? `Remettre « ${ev.title} » à venir` : `Marquer « ${ev.title} » comme survenu`}
                onClick={() => patchEvent(ev.id, { done: !ev.done })}
              >
                {ev.done && <Icon id="i-check" />}
              </button>
              {editEv === ev.id ? (
                <div className="scp-edit">
                  <input className="scp-in big" value={ev.title} autoFocus aria-label="Titre de l'événement" onChange={(e) => patchEvent(ev.id, { title: e.target.value }, 600)} onBlur={(e) => !e.target.value.trim() && patchEvent(ev.id, { title: "Sans titre" })} />
                  <textarea className="scp-in" rows={3} value={ev.detail} placeholder="Précisions, indices, lieu, moment…" aria-label="Précisions" onChange={(e) => patchEvent(ev.id, { detail: e.target.value }, 600)} />
                  <div className="scp-row">
                    <button type="button" className="btn sm" onClick={() => moveEvent(ev.id, -1)} disabled={i === 0} aria-label="Monter">
                      ↑
                    </button>
                    <button type="button" className="btn sm" onClick={() => moveEvent(ev.id, 1)} disabled={i === events.length - 1} aria-label="Descendre">
                      ↓
                    </button>
                    <DeleteButton onConfirm={() => removeEvent(ev)} />
                    <button type="button" className="btn p sm" onClick={() => setEditEv(null)}>
                      Terminé
                    </button>
                  </div>
                </div>
              ) : (
                <div className="scp-body">
                  <b>{ev.title}</b>
                  {ev.detail && <p>{ev.detail}</p>}
                </div>
              )}
              {editEv !== ev.id && (
                <button type="button" className="scp-pen" aria-label={`Modifier « ${ev.title} »`} onClick={() => setEditEv(ev.id)}>
                  <Icon id="i-edit" />
                </button>
              )}
            </li>
          ))}
          {!events.length && <li className="scp-empty">Aucun événement. Ajoutez le premier ci-dessous.</li>}
        </ul>
        <form className="scp-add" onSubmit={addEvent}>
          <input className="scp-in big" value={nev.title} onChange={(e) => setNev({ ...nev, title: e.target.value })} placeholder="Nouvel événement…" aria-label="Nouvel événement" />
          <input className="scp-in" value={nev.detail} onChange={(e) => setNev({ ...nev, detail: e.target.value })} placeholder="Précision (facultatif)" aria-label="Précision" />
          <button className="btn p" type="submit" disabled={!nev.title.trim()}>
            <Icon id="i-plus" />
            Ajouter
          </button>
        </form>
      </section>)}

      {tab === "jeu" && (
        <section className="scp-col scp-pjcol" aria-label="Personnages des joueurs">
          <header>
            <h3>Joueurs</h3>
            <span>
              {pjs.length} personnage{pjs.length > 1 ? "s" : ""}
            </span>
          </header>
          <div className="scp-scroll">
            <PlayersBoard players={pjs} onOpen={setSheet} />
          </div>
        </section>
      )}
      {tab === "notes" && <PlayNotes storyId={story.id} nodes={nodes} current={current} lists={lists} players={pjs} open={note} onOpen={setNote} />}
      {tab === "cartes" && <MapGallery />}
      {tab === "images" && <PlayImages storyId={story.id} players={pjs} />}
      {tab !== "jeu" && tab !== "notes" && tab !== "cartes" && tab !== "images" && (
        <EntryTable
          key={tab}
          kind={tab}
          entries={lists[tab]}
          disabled={tab === "perso" ? missing : missingThings}
          onPatch={(id, v, delay) => patchEntry(tab, id, v, delay)}
          onAdd={(v) => addEntry(tab, v)}
          onRemove={(c) => removeEntry(tab, c)}
          DeleteButton={DeleteButton}
        />
      )}
      {openSheet && <PlayerSheet p={openSheet} onClose={closeSheet} onChar={(v) => patchPj(openSheet.c.id, v)} onPriv={(v) => patchPriv(openSheet.c.id, v)} />}
      <p className="fxp-tip scp-tip">
        {tab === "jeu"
          ? "Cliquez sur la case d'un événement quand il survient, et sur un joueur pour ouvrir sa fiche. Tout est enregistré au fil de l'eau."
          : tab === "notes"
            ? "Survolez un nom souligné pour voir sa fiche, cliquez sur une image pour l'ouvrir en grand."
            : tab === "cartes"
              ? "Cliquez sur une carte pour l'ouvrir en grand et zoomer dessus."
              : tab === "images"
                ? "Cliquez sur une image pour l'ouvrir en grand et l'envoyer aux joueurs."
                : "Cliquez sur un titre de colonne pour trier, sur le crayon pour modifier une ligne. Tout est enregistré au fil de l'eau."}
      </p>
    </div>,
    document.body,
  );
}

/** Suppression en deux clics, sans fenêtre du navigateur (qui ferait sortir du plein écran). */
function DeleteButton({ onConfirm }: { onConfirm: () => void }) {
  const [ask, setAsk] = useState(false);
  if (!ask)
    return (
      <button type="button" className="btn g sm scp-del" onClick={() => setAsk(true)}>
        Supprimer
      </button>
    );
  return (
    <span className="scp-del scp-ask" role="group" aria-label="Confirmer la suppression">
      Supprimer ?
      <button type="button" className="btn sm scp-yes" autoFocus onClick={onConfirm}>
        Oui
      </button>
      <button type="button" className="btn sm" onClick={() => setAsk(false)}>
        Non
      </button>
    </span>
  );
}
