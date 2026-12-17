"use client";
import Link from "next/link";
import { Fragment, useMemo, useState } from "react";
import { ACTION_LABEL, TARGET_LABEL, describe, type JournalRow, type JournalTarget } from "@/lib/journal";

const DAY = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const HOUR = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" });

export function JournalView({ rows, more }: { rows: JournalRow[]; more: number }) {
  const [who, setWho] = useState("");
  const [perso, setPerso] = useState("");
  const [what, setWhat] = useState("");

  const players = useMemo(() => uniq(rows.map((r) => [r.actor_id ?? "", r.actor_name || "Compte supprimé"])), [rows]);
  const persos = useMemo(() => uniq(rows.filter((r) => r.character_id).map((r) => [r.character_id!, r.character_name || "Sans nom"])), [rows]);

  const shown = rows.filter((r) => (!who || r.actor_id === who) && (!perso || r.character_id === perso) && (!what || r.target === what));
  const days = new Map<string, JournalRow[]>();
  for (const r of shown) {
    const d = DAY.format(new Date(r.last_at));
    days.set(d, [...(days.get(d) ?? []), r]);
  }

  return (
    <>
      <div className="jr-filters">
        <select value={who} onChange={(e) => setWho(e.target.value)} aria-label="Joueur">
          <option value="">Tous les joueurs</option>
          {players.map(([id, n]) => (
            <option key={id} value={id}>
              {n}
            </option>
          ))}
        </select>
        <select value={perso} onChange={(e) => setPerso(e.target.value)} aria-label="Personnage">
          <option value="">Tous les personnages</option>
          {persos.map(([id, n]) => (
            <option key={id} value={id}>
              {n}
            </option>
          ))}
        </select>
        <select value={what} onChange={(e) => setWhat(e.target.value)} aria-label="Partie modifiée">
          <option value="">Tout</option>
          {(Object.keys(TARGET_LABEL) as JournalTarget[]).map((t) => (
            <option key={t} value={t}>
              {TARGET_LABEL[t]}
            </option>
          ))}
        </select>
      </div>

      {!shown.length && <div className="card jr-empty">Aucune modification pour l&apos;instant.</div>}

      {[...days].map(([day, list]) => (
        <section key={day} className="jr-day">
          <h3>{day}</h3>
          <div className="card">
            {list.map((r) => {
              const lines = describe(r);
              const start = HOUR.format(new Date(r.at)),
                end = HOUR.format(new Date(r.last_at));
              return (
                <article key={r.id} className="jr-row">
                  <div className="jr-head">
                    <time dateTime={r.last_at}>{start === end ? start : `${start} – ${end}`}</time>
                    <b>{r.actor_name || "Compte supprimé"}</b> {ACTION_LABEL[r.action]} <span className="badge">{TARGET_LABEL[r.target]}</span>
                    {r.character_id && (
                      <>
                        {" "}
                        de{" "}
                        <Link href={`/personnages/${r.character_id}${r.target === "bourse" ? "/inventaire" : ""}`}>{r.character_name || "Sans nom"}</Link>
                      </>
                    )}
                  </div>
                  {lines.length > 0 && (
                    <ul>
                      {lines.map((l, i) => (
                        <li key={i}>
                          <span className="jr-l">{l.label}</span> {l.text}
                          {(l.before || l.after) && (
                            <details>
                              <summary>Voir le texte</summary>
                              <dl>
                                {l.before !== undefined && (
                                  <Fragment>
                                    <dt>Avant</dt>
                                    <dd className="jr-old">{l.before || "(vide)"}</dd>
                                  </Fragment>
                                )}
                                {l.after !== undefined && (
                                  <Fragment>
                                    <dt>Après</dt>
                                    <dd className="jr-new">{l.after || "(vide)"}</dd>
                                  </Fragment>
                                )}
                              </dl>
                            </details>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      ))}

      {more > 0 && (
        <p style={{ textAlign: "center" }}>
          <Link className="btn" href={`/compte/journal?n=${more}`} scroll={false}>
            Voir les modifications plus anciennes
          </Link>
        </p>
      )}
    </>
  );
}

function uniq(pairs: string[][]) {
  const m = new Map<string, string>();
  for (const [id, n] of pairs) if (!m.has(id)) m.set(id, n);
  return [...m].sort((a, b) => a[1].localeCompare(b[1], "fr"));
}
