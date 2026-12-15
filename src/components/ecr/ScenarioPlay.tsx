"use client";
/* Mode « En jeu » d'un scénario : plein écran, piste des événements et liste des personnages. */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "@/components/icons";
import { RichText } from "@/components/RichText";
import { closeOnFsExit, enterFs, exitFs, fsElement, fsSupported, onFsChange } from "@/lib/fullscreen";
import { createClient } from "@/lib/supabase/client";
import type { Attitude, ScenarioCharacter, ScenarioEvent, ScriptNode, Story } from "@/lib/types";

export type PlayerChar = { id: string; name: string; player: string; hp_cur: number; hp_max: number; mana_cur: number; mana_max: number; dead: boolean };

type Props = {
  story: Story;
  nodes: ScriptNode[];
  events: ScenarioEvent[];
  characters: ScenarioCharacter[];
  players: PlayerChar[];
  missing: boolean; // le script SQL n'a pas encore été lancé
  onClose: (changed: { events: ScenarioEvent[]; characters: ScenarioCharacter[]; current: string | null }) => void;
};

const ATT: { k: Attitude; n: string }[] = [
  { k: "", n: "Sans avis" },
  { k: "allie", n: "Allié" },
  { k: "neutre", n: "Neutre" },
  { k: "hostile", n: "Hostile" },
];
const attLabel = (a: Attitude) => ATT.find((x) => x.k === a)?.n ?? "";
const isTyping = (t: EventTarget | null) => t instanceof HTMLElement && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT");

export function ScenarioPlay({ story, nodes, events: evInit, characters: chInit, players, missing, onClose }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [events, setEvents] = useState(() => [...evInit].sort((a, b) => a.sort - b.sort));
  const [chars, setChars] = useState(() => [...chInit].sort((a, b) => a.sort - b.sort));
  const [editEv, setEditEv] = useState<string | null>(null);
  const [editCh, setEditCh] = useState<string | null>(null);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [filter, setFilter] = useState("");
  const [err, setErr] = useState(missing ? "Le script SQL « scénario en jeu » n'a pas encore été lancé dans Supabase : rien ne peut être enregistré." : "");
  const [nev, setNev] = useState({ title: "", detail: "" });
  const [nch, setNch] = useState<{ name: string; role: string; attitude: Attitude }>({ name: "", role: "", attitude: "" });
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
  const latest = useRef({ events, chars, current, onClose });
  useLayoutEffect(() => {
    latest.current = { events, chars, current, onClose };
  });
  const done = () => latest.current.onClose({ events: latest.current.events, characters: latest.current.chars, current: latest.current.current });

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

  /* ---------- Personnages ---------- */
  async function addChar(e: React.FormEvent) {
    e.preventDefault();
    const name = nch.name.trim();
    if (!name) return;
    const sort = chars.length ? Math.max(...chars.map((x) => x.sort)) + 1 : 0;
    const { data, error } = await supabase
      .from("scenario_characters")
      .insert({ story_id: story.id, name, role: nch.role.trim(), attitude: nch.attitude, sort })
      .select()
      .single();
    report(error);
    if (error) return;
    setChars((v) => [...v, data as ScenarioCharacter]);
    setNch({ name: "", role: "", attitude: nch.attitude });
    setTimeout(() => ref.current?.querySelector(".scp-chars li:last-child")?.scrollIntoView({ block: "nearest" }), 30);
  }
  function patchChar(id: string, v: Partial<ScenarioCharacter>, delay = 0) {
    setChars((xs) => xs.map((x) => (x.id === id ? { ...x, ...v } : x)));
    const run = async () => report((await supabase.from("scenario_characters").update(v).eq("id", id)).error);
    if (delay) later(`ch:${id}:${Object.keys(v).join()}`, run, delay);
    else run();
  }
  async function removeChar(c: ScenarioCharacter) {
    const { error } = await supabase.from("scenario_characters").delete().eq("id", c.id);
    report(error);
    if (!error) setChars((xs) => xs.filter((x) => x.id !== c.id));
    setEditCh(null);
  }
  const q = filter.trim().toLowerCase();
  const shown = q ? chars.filter((c) => `${c.name} ${c.role} ${c.notes}`.toLowerCase().includes(q)) : chars;

  return createPortal(
    <div className="scp" ref={ref} role="dialog" aria-modal="true" aria-label={`En jeu : ${story.title}`}>
      <div className="fxp-top scp-top">
        <div>
          <small>En jeu · Scénario</small>
          <h2>{story.title}</h2>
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
      <section className="scp-story" aria-label="Où en est le scénario">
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
            {order[curIdx].n.content ? <RichText key={order[curIdx].n.id} value={order[curIdx].n.content} /> : <p className="scp-none">Cette scène n&apos;a pas encore de texte.</p>}
          </div>
        )}
      </section>

      {/* Piste des événements */}
      <section className="scp-col scp-evcol" aria-label="Événements">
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
      </section>

      {/* Personnages */}
      <section className="scp-col scp-chcol" aria-label="Personnages">
        <header>
          <h3>Personnages</h3>
          <span>{chars.length}</span>
        </header>
        <div className="scp-scroll">
        {players.length > 0 && (
          <ul className="scp-pjs" aria-label="Personnages des joueurs">
            {players.map((p) => (
              <li key={p.id} className={p.dead ? "dead" : ""}>
                <b>{p.dead ? "✝ " : ""}{p.name}</b>
                <small>{p.player}</small>
                <span className="pv" title="Points de vie">
                  ♥ {p.hp_cur}/{p.hp_max}
                </span>
                <span className="mana" title="Mana">
                  ✦ {p.mana_cur}/{p.mana_max}
                </span>
              </li>
            ))}
          </ul>
        )}
        {chars.length > 6 && <input className="scp-in scp-filter" type="search" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Chercher un personnage…" aria-label="Chercher un personnage" />}
        <ul className="scp-chars">
          {shown.map((c) => {
            const isOpen = open.has(c.id);
            return (
              <li key={c.id} className={`scp-ch ${c.attitude || "none"}` + (c.dead ? " dead" : "")}>
                {editCh === c.id ? (
                  <div className="scp-edit">
                    <input className="scp-in big" value={c.name} autoFocus aria-label="Nom" onChange={(e) => patchChar(c.id, { name: e.target.value }, 600)} onBlur={(e) => !e.target.value.trim() && patchChar(c.id, { name: "Sans nom" })} />
                    <input className="scp-in" value={c.role} placeholder="Rôle (aubergiste, chef des gardes…)" aria-label="Rôle" onChange={(e) => patchChar(c.id, { role: e.target.value }, 600)} />
                    <textarea className="scp-in" rows={3} value={c.notes} placeholder="Notes : apparence, voix, ce qu'il sait…" aria-label="Notes" onChange={(e) => patchChar(c.id, { notes: e.target.value }, 600)} />
                    <div className="scp-row">
                      <select className="scp-in sm" value={c.attitude} aria-label="Attitude" onChange={(e) => patchChar(c.id, { attitude: e.target.value as Attitude })}>
                        {ATT.map((a) => (
                          <option key={a.k} value={a.k}>
                            {a.n}
                          </option>
                        ))}
                      </select>
                      <label className="scp-chk">
                        <input type="checkbox" checked={c.dead} onChange={(e) => patchChar(c.id, { dead: e.target.checked })} />
                        Mort
                      </label>
                      <DeleteButton onConfirm={() => removeChar(c)} />
                      <button type="button" className="btn p sm" onClick={() => setEditCh(null)}>
                        Terminé
                      </button>
                    </div>
                  </div>
                ) : (
                  <button type="button" className="scp-chbody" aria-expanded={isOpen} onClick={() => setOpen((s) => (s.has(c.id) ? s.delete(c.id) : s.add(c.id), new Set(s)))}>
                    <span className="scp-chname">
                      <b>
                        {c.dead ? "✝ " : ""}
                        {c.name}
                      </b>
                      {c.attitude && <em className={`scp-att ${c.attitude}`}>{attLabel(c.attitude)}</em>}
                    </span>
                    {c.role && <small>{c.role}</small>}
                    {isOpen && <p>{c.notes || "Pas de notes."}</p>}
                  </button>
                )}
                {editCh !== c.id && (
                  <button type="button" className="scp-pen" aria-label={`Modifier ${c.name}`} onClick={() => setEditCh(c.id)}>
                    <Icon id="i-edit" />
                  </button>
                )}
              </li>
            );
          })}
          {!chars.length && <li className="scp-empty">Aucun personnage. Ajoutez-en un ci-dessous.</li>}
          {chars.length > 0 && !shown.length && <li className="scp-empty">Aucun personnage ne correspond.</li>}
        </ul>
        </div>
        <form className="scp-add" onSubmit={addChar}>
          <input className="scp-in big" value={nch.name} onChange={(e) => setNch({ ...nch, name: e.target.value })} placeholder="Nouveau personnage…" aria-label="Nom du nouveau personnage" />
          <div className="scp-row">
            <input className="scp-in" value={nch.role} onChange={(e) => setNch({ ...nch, role: e.target.value })} placeholder="Rôle (facultatif)" aria-label="Rôle" />
            <select className="scp-in sm" value={nch.attitude} onChange={(e) => setNch({ ...nch, attitude: e.target.value as Attitude })} aria-label="Attitude">
              {ATT.map((a) => (
                <option key={a.k} value={a.k}>
                  {a.n}
                </option>
              ))}
            </select>
          </div>
          <button className="btn p" type="submit" disabled={!nch.name.trim()}>
            <Icon id="i-plus" />
            Ajouter
          </button>
        </form>
      </section>
      <p className="fxp-tip scp-tip">Cliquez sur la case d&apos;un événement quand il survient. Cliquez sur un personnage pour lire ses notes, sur le crayon pour le modifier. Tout est enregistré au fil de l&apos;eau.</p>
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
