"use client";
/* Mode « En jeu » d'un scénario : plein écran, piste des événements et liste des personnages. */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "@/components/icons";
import { createClient } from "@/lib/supabase/client";
import type { Attitude, ScenarioCharacter, ScenarioEvent, Story } from "@/lib/types";

export type PlayerChar = { id: string; name: string; player: string; hp_cur: number; hp_max: number; mana_cur: number; mana_max: number; dead: boolean };

type Props = {
  story: Story;
  events: ScenarioEvent[];
  characters: ScenarioCharacter[];
  players: PlayerChar[];
  missing: boolean; // le script SQL n'a pas encore été lancé
  onClose: (changed: { events: ScenarioEvent[]; characters: ScenarioCharacter[] }) => void;
};

const ATT: { k: Attitude; n: string }[] = [
  { k: "", n: "Sans avis" },
  { k: "allie", n: "Allié" },
  { k: "neutre", n: "Neutre" },
  { k: "hostile", n: "Hostile" },
];
const attLabel = (a: Attitude) => ATT.find((x) => x.k === a)?.n ?? "";
const isTyping = (t: EventTarget | null) => t instanceof HTMLElement && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT");

export function ScenarioPlay({ story, events: evInit, characters: chInit, players, missing, onClose }: Props) {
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
  const supabase = createClient();

  // Enregistrements différés (texte tapé), exécutés tout de suite à la fermeture.
  const timers = useRef(new Map<string, { t: ReturnType<typeof setTimeout>; run: () => void }>());
  const later = (key: string, run: () => void, delay = 500) => {
    const m = timers.current;
    if (m.has(key)) clearTimeout(m.get(key)!.t);
    m.set(key, { t: setTimeout(() => (m.delete(key), run()), delay), run });
  };
  const latest = useRef({ events, chars, onClose });
  useLayoutEffect(() => {
    latest.current = { events, chars, onClose };
  });
  const close = () => latest.current.onClose({ events: latest.current.events, characters: latest.current.chars });

  useEffect(() => {
    const m = timers.current;
    document.documentElement.classList.add("fxp-lock");
    ref.current?.requestFullscreen?.().catch(() => {});
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (isTyping(e.target)) return (e.target as HTMLElement).blur();
      latest.current.onClose({ events: latest.current.events, characters: latest.current.chars });
    };
    const fsc = () => !document.fullscreenElement && latest.current.onClose({ events: latest.current.events, characters: latest.current.chars });
    document.addEventListener("keydown", esc);
    document.addEventListener("fullscreenchange", fsc);
    setTimeout(() => ref.current?.querySelector(".scp-ev.now")?.scrollIntoView({ block: "center" }), 120);
    return () => {
      m.forEach((x) => (clearTimeout(x.t), x.run()));
      m.clear();
      document.documentElement.classList.remove("fxp-lock");
      document.removeEventListener("keydown", esc);
      document.removeEventListener("fullscreenchange", fsc);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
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
    setTimeout(() => ref.current?.querySelector(".scp-track li:last-child")?.scrollIntoView({ block: "nearest" }), 30);
  }
  function patchEvent(id: string, v: Partial<ScenarioEvent>, delay = 0) {
    setEvents((xs) => xs.map((x) => (x.id === id ? { ...x, ...v } : x)));
    const run = async () => report((await supabase.from("scenario_events").update(v).eq("id", id)).error);
    if (delay) later(`ev:${id}:${Object.keys(v).join()}`, run, delay);
    else run();
  }
  async function removeEvent(ev: ScenarioEvent) {
    if (!confirm(`Supprimer l'événement « ${ev.title} » ?`)) return;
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
  const nowId = events.find((x) => !x.done)?.id;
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
    if (!confirm(`Supprimer « ${c.name} » de la liste ?`)) return;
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
          <button type="button" className="btn" onClick={close}>
            <Icon id="i-x" />
            <span>Quitter le mode jeu</span>
          </button>
        </div>
      </div>
      {err && <p className="scp-err">{err}</p>}

      {/* Piste des événements */}
      <section className="scp-col scp-evcol" aria-label="Piste des événements">
        <header>
          <h3>Piste des événements</h3>
          <span>
            {doneCount} / {events.length} passé{doneCount > 1 ? "s" : ""}
          </span>
        </header>
        <ol className="scp-track">
          {events.map((ev, i) => {
            const st = ev.done ? "done" : ev.id === nowId ? "now" : "next";
            return (
              <li key={ev.id} className={`scp-ev ${st}`}>
                <button
                  type="button"
                  className="scp-dot"
                  aria-pressed={ev.done}
                  title={ev.done ? "Marquer comme à venir" : "Marquer comme passé"}
                  aria-label={ev.done ? `Remettre « ${ev.title} » à venir` : `Marquer « ${ev.title} » comme passé`}
                  onClick={() => patchEvent(ev.id, { done: !ev.done })}
                >
                  {ev.done ? <Icon id="i-check" /> : i + 1}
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
                      <button type="button" className="btn g sm scp-del" onClick={() => removeEvent(ev)}>
                        Supprimer
                      </button>
                      <button type="button" className="btn p sm" onClick={() => setEditEv(null)}>
                        Terminé
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="scp-body">
                    {st === "now" && <em className="scp-now">En cours</em>}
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
            );
          })}
          {!events.length && <li className="scp-empty">Aucun événement. Ajoutez le premier ci-dessous.</li>}
        </ol>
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
                      <button type="button" className="btn g sm scp-del" onClick={() => removeChar(c)}>
                        Supprimer
                      </button>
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
      <p className="fxp-tip scp-tip">Cliquez sur un rond pour marquer un événement comme passé. Cliquez sur un personnage pour lire ses notes, sur le crayon pour le modifier. Tout est enregistré au fil de l&apos;eau.</p>
    </div>,
    document.body,
  );
}
