"use client";
/* Mode « En jeu » d'un scénario : la piste des personnages joueurs (vie, mana, bourse) et leur fiche en fenêtre. */
import { useEffect, useRef } from "react";
import { portraitSvg } from "@/components/Art";
import { Icon } from "@/components/icons";
import { COINS, CoinIcon, type CoinKey } from "@/components/perso/coins";
import { PlaySheet } from "@/components/perso/Fiche";
import { fullName, mediaUrl } from "@/lib/media";
import type { Character, CharacterPrivate } from "@/lib/types";

export type PlayerChar = { c: Character; priv: CharacterPrivate | null; player: string };

function Portrait({ c, cls }: { c: Character; cls: string }) {
  return (
    <span className={cls} aria-hidden="true">
      {c.portrait ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={mediaUrl(c.portrait)} alt="" />
      ) : (
        <span dangerouslySetInnerHTML={{ __html: portraitSvg(c.id) }} />
      )}
    </span>
  );
}

function Bar({ t, cur, max }: { t: "pv" | "mana"; cur: number; max: number }) {
  return (
    <div className={`scp-bar ${t}` + (max && cur / max <= 0.25 ? " low" : "")} title={t === "pv" ? "Points de vie" : "Mana"}>
      <span className="scp-bar-l">{t === "pv" ? "♥ PV" : "✦ Mana"}</span>
      <span className="scp-bar-t">
        <em style={{ width: `${max ? Math.min(100, (cur / max) * 100) : 0}%` }} />
      </span>
      <b>
        {cur}
        <small>/{max}</small>
      </b>
    </div>
  );
}

/** Grande piste des personnages joueurs : un clic ouvre la fiche. */
export function PlayersBoard({ players, onOpen }: { players: PlayerChar[]; onOpen: (id: string) => void }) {
  if (!players.length) return <p className="scp-empty">Aucun personnage joueur n&apos;est rattaché à cette histoire. Choisissez l&apos;histoire dans la fiche de chaque personnage.</p>;
  return (
    <ul className="scp-board">
      {players.map(({ c, priv, player }) => (
        <li key={c.id}>
          <button type="button" className={"scp-pj" + (c.dead ? " dead" : "")} onClick={() => onOpen(c.id)} aria-label={`Ouvrir la fiche de ${fullName(c)}`}>
            <Portrait c={c} cls="scp-pj-port" />
            <span className="scp-pj-name">
              <b>
                {c.dead ? "✝ " : ""}
                {fullName(c)}
              </b>
              <small>{[c.title, player].filter(Boolean).join(" · ") || "\u00a0"}</small>
            </span>
            <span className="scp-pj-bars">
              <Bar t="pv" cur={c.hp_cur} max={c.hp_max} />
              <Bar t="mana" cur={c.mana_cur} max={c.mana_max} />
            </span>
            <span className="scp-pj-purse" aria-label="Bourse">
              {priv ? (
                COINS.map((k) => (
                  <span key={k.k} className="scp-coin" title={k.aria}>
                    <CoinIcon svg={k.svg} />
                    <b>{priv[k.k]}</b>
                  </span>
                ))
              ) : (
                <small>Bourse inconnue</small>
              )}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

type SheetProps = {
  p: PlayerChar;
  onClose: () => void;
  onChar: (patch: Partial<Character>) => void;
  onPriv: (patch: Partial<CharacterPrivate>) => void;
};

/** Fiche d'un personnage joueur, en fenêtre au-dessus du mode jeu (dans l'élément plein écran). */
export function PlayerSheet({ p, onClose, onChar, onPriv }: SheetProps) {
  const { c, priv, player } = p;
  const ref = useRef<HTMLDivElement>(null);
  const dead = c.dead === true;

  useEffect(() => {
    ref.current?.querySelector<HTMLElement>(".scp-pop-x")?.focus();
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopImmediatePropagation();
      onClose();
    };
    document.addEventListener("keydown", esc, true);
    return () => document.removeEventListener("keydown", esc, true);
  }, [onClose]);

  const step = (t: "pv" | "mana", d: number) =>
    t === "pv" ? onChar({ hp_cur: Math.max(0, Math.min(c.hp_max, c.hp_cur + d)) }) : onChar({ mana_cur: Math.max(0, Math.min(c.mana_max, c.mana_cur + d)) });
  const gauge = (t: "pv" | "mana") => {
    const v = t === "pv" ? c.hp_cur : c.mana_cur,
      mx = t === "pv" ? c.hp_max : c.mana_max;
    const label = t === "pv" ? "point de vie" : "point de mana";
    return (
      <div className={`scp-pop-g ${t}` + (mx && v / mx <= 0.25 ? " low" : "")}>
        <h4>{t === "pv" ? "♥ Points de vie" : "✦ Mana"}</h4>
        <div className="scp-pop-row">
          <button type="button" className="scp-pm" disabled={dead || v <= 0} onClick={() => step(t, -1)} aria-label={`Retirer un ${label}`}>
            −
          </button>
          <b>
            {v}
            <small> / {mx}</small>
          </b>
          <button type="button" className="scp-pm" disabled={dead || v >= mx} onClick={() => step(t, 1)} aria-label={`Ajouter un ${label}`}>
            +
          </button>
        </div>
        <span className="scp-bar-t">
          <em style={{ width: `${mx ? Math.min(100, (v / mx) * 100) : 0}%` }} />
        </span>
      </div>
    );
  };
  const list = (title: string, xs: string[], cls: string) => (
    <div className={`scp-pop-list ${cls}`}>
      <h4>{title}</h4>
      {xs.length ? (
        <ul>
          {xs.map((x, i) => (
            <li key={i}>{x}</li>
          ))}
        </ul>
      ) : (
        <p>Aucune</p>
      )}
    </div>
  );
  const ident = (
    [
      ["Naissance", c.birth],
      ["Sexe", c.sex],
      ["Magie", c.magic],
      ["Religion", c.religion],
    ] as const
  ).filter(([, v]) => v);

  return (
    <div className="scp-pop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="scp-pop-card" ref={ref} role="dialog" aria-modal="true" aria-label={`Fiche de ${fullName(c)}`}>
        <header className="scp-pop-h">
          <Portrait c={c} cls="scp-pj-port big" />
          <div>
            <small>Fiche de personnage{player ? ` · joué par ${player}` : ""}</small>
            <h3>
              {dead ? "✝ " : ""}
              {fullName(c)}
            </h3>
            {c.title && <p>{c.title}</p>}
            {ident.length > 0 && (
              <dl>
                {ident.map(([k, v]) => (
                  <div key={k}>
                    <dt>{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
          <div className="scp-pop-acts">
            <a className="btn g sm" href={`/personnages/${c.id}`} target="_blank" rel="noreferrer" title="Ouvrir la fiche complète dans un nouvel onglet">
              <Icon id="i-doc" />
              <span>Fiche complète</span>
            </a>
            <button type="button" className="btn sm scp-pop-x" onClick={onClose}>
              <Icon id="i-x" />
              <span>Fermer</span>
            </button>
          </div>
        </header>
        {dead && <p className="scp-pop-dead">✝ Ce personnage est mort : sa fiche n&apos;est plus modifiable.</p>}
        <div className="scp-pop-gs">
          {gauge("pv")}
          {gauge("mana")}
        </div>
        {priv && (
          <div className="scp-pop-purse">
            <h4>Bourse</h4>
            <div>
              {COINS.map((k) => (
                <div key={k.k} className="scp-pop-coin">
                  <CoinIcon svg={k.svg} />
                  <span>{k.n}</span>
                  <div className="scp-pop-row sm">
                    <button type="button" className="scp-pm" disabled={dead || priv[k.k] <= 0} onClick={() => onPriv({ [k.k]: Math.max(0, priv[k.k] - 1) } as Partial<Record<CoinKey, number>>)} aria-label={`Retirer un ${k.n}`}>
                      −
                    </button>
                    <b>{priv[k.k]}</b>
                    <button type="button" className="scp-pm" disabled={dead} onClick={() => onPriv({ [k.k]: priv[k.k] + 1 } as Partial<Record<CoinKey, number>>)} aria-label={`Ajouter un ${k.n}`}>
                      +
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
        <PlaySheet c={c} />
        <div className="scp-pop-lists">
          {list("Maladies", c.maladies, "y")}
          {list("Malédictions", c.maledictions, "b")}
        </div>
      </div>
    </div>
  );
}
