"use client";
/* Fiche de personnage (reprise de la maquette validée) + mode « En jeu » plein écran. */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { portraitSvg } from "@/components/Art";
import { Icon } from "@/components/icons";
import { COINS, CoinIcon, type CoinKey } from "@/components/perso/coins";
import { MapGallery } from "@/components/enc/MapGallery";
import { ImageInbox } from "@/components/perso/ImageInbox";
import { closeOnFsExit, enterFs, exitFs, fsElement, fsSupported, onFsChange } from "@/lib/fullscreen";
import { createClient } from "@/lib/supabase/client";
import { fullName, mediaUrl } from "@/lib/media";
import { EXP_BONUS, SKILLS, STATS, skillMod, skillValue, withSkillMod } from "@/lib/skills";
import { pickFile, uploadImage } from "@/lib/upload";
import { PrintSheet } from "@/components/perso/PrintSheet";
import { PortraitCropper } from "@/components/perso/PortraitCropper";
import type { Character, CharacterPrivate } from "@/lib/types";

type Props = {
  character: Character;
  priv: CharacterPrivate | null; // null : pas le droit de voir la bourse
  canEdit: boolean;
  canSeePrivate: boolean;
  isMj: boolean;
  isOwner: boolean;
  playerName: string;
  players: { id: string; display_name: string }[];
  stories: { id: string; title: string }[];
};

const APT_LABEL: Record<string, string> = { p: "Positive", n: "Négative", c: "Compétence" };

const ROT = [-2.2, 1.6, -0.8, 2.4, -1.4];

export function Fiche({ character, priv: privInit, canEdit, canSeePrivate, isMj, isOwner, playerName, players, stories }: Props) {
  const router = useRouter();
  const [c, setC] = useState(character);
  const [priv, setPriv] = useState(privInit);
  const [ed, setEd] = useState(false);
  const [play, setPlay] = useState(false);
  const [err, setErr] = useState("");
  const [aptName, setAptName] = useState("");
  const [aptKind, setAptKind] = useState<"p" | "n" | "c">("p");
  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const supabase = createClient();

  // Enregistrement (regroupé par champ, 400 ms après le dernier changement)
  function save(patch: Partial<Character>, delay = 400) {
    setC((x) => ({ ...x, ...patch }));
    const key = Object.keys(patch).join(",");
    clearTimeout(timers.current[key]);
    timers.current[key] = setTimeout(async () => {
      const { error } = await supabase.from("characters").update(patch).eq("id", c.id);
      setErr(error ? "Non enregistré : " + error.message : "");
    }, delay);
  }
  function savePriv(patch: Partial<CharacterPrivate>) {
    if (!priv) return;
    setPriv((x) => (x ? { ...x, ...patch } : x));
    const key = "p:" + Object.keys(patch).join(",");
    clearTimeout(timers.current[key]);
    timers.current[key] = setTimeout(async () => {
      const { error } = await supabase.from("character_private").update(patch).eq("character_id", c.id);
      setErr(error ? "Non enregistré : " + error.message : "");
    }, 400);
  }

  const name = fullName(c);
  const field = (label: string, k: "lastname" | "firstname" | "birth" | "sex" | "magic" | "religion") => (
    <label>
      <small>{label}</small>
      <input
        className="fxi"
        value={k === "lastname" ? c[k].toUpperCase() : c[k]}
        readOnly={!ed}
        onChange={(e) => save({ [k]: e.target.value } as Partial<Character>, 700)}
        onBlur={() => (k === "lastname" || k === "firstname") && setTimeout(() => router.refresh(), 900)}
      />
    </label>
  );

  const track = (t: "pv" | "mana") => {
    const cur = t === "pv" ? c.hp_cur : c.mana_cur,
      mx = t === "pv" ? c.hp_max : c.mana_max;
    const boxes = [];
    for (let n = mx; n >= 0; n--)
      boxes.push(
        <button key={n} type="button" className={n <= cur ? "on" : ""} disabled={!canEdit} aria-label={String(n)} onClick={() => save(t === "pv" ? { hp_cur: n } : { mana_cur: n })}>
          {n}
        </button>,
      );
    return (
      <div className={`card fx-track ${t}`}>
        <div className="fx-th">
          <h4>{t === "pv" ? "♥ Points de vie" : "✦ Mana"}</h4>
          <label>
            max
            <input
              type="number"
              min={t === "pv" ? 1 : 0}
              max={99}
              className="fxmax"
              value={mx}
              readOnly={!ed}
              onChange={(e) => {
                const v = Math.max(0, Math.min(99, +e.target.value || 0));
                save(t === "pv" ? { hp_max: v, hp_cur: Math.min(c.hp_cur, v) } : { mana_max: v, mana_cur: Math.min(c.mana_cur, v) });
              }}
            />
          </label>
        </div>
        <div className="fx-box">{boxes}</div>
        <div className="fx-cur">
          <b>{cur}</b> / {mx}
        </div>
      </div>
    );
  };

  const list = (k: "maladies" | "maledictions", title: string, cls: string, rot: string, ph: string) => (
    <div className={`fx-list fx-pi ${cls}`} style={{ ["--r" as string]: rot }}>
      <h4>{title}</h4>
      <ul>
        {c[k].length ? (
          c[k].map((x, i) => (
            <li key={i}>
              <span>{x}</span>
              <button type="button" className="fx-x" aria-label="Retirer" onClick={() => save({ [k]: c[k].filter((_, j) => j !== i) } as Partial<Character>, 0)}>
                ×
              </button>
            </li>
          ))
        ) : (
          <li className="fx-empty">Aucune entrée.</li>
        )}
      </ul>
      <form
        className="fx-add"
        onSubmit={(e) => {
          e.preventDefault();
          const i = e.currentTarget.querySelector("input")!;
          const v = i.value.trim();
          if (!v) return;
          save({ [k]: [...c[k], v] } as Partial<Character>, 0);
          i.value = "";
        }}
      >
        <input placeholder={ph} aria-label={ph} />
        <button className="btn" type="submit">
          Ajouter
        </button>
      </form>
    </div>
  );

  return (
    <>
      <div className="crumb">
        Personnages{c.story_name ? ` / ${c.story_name}` : ""} / <b>{name}</b>
      </div>
      <div className="ph">
        <div>
          <h2>{name}</h2>
          <p>
            {[c.title, playerName ? `joué par ${playerName}` : "", c.story_name ? `histoire « ${c.story_name} »` : ""].filter(Boolean).join(" · ") || "Personnage"}
          </p>
        </div>
        <div className="acts">
          <div className="tabs">
            <a className="on">Fiche</a>
            {canSeePrivate && (
              <>
                <Link href={`/personnages/${c.id}/notes`}>Notes</Link>
                <Link href={`/personnages/${c.id}/inventaire`}>Inventaire</Link>
              </>
            )}
          </div>
          <button className="btn g fx-pdf" onClick={() => printSheet(name)} title="Enregistrer la fiche en PDF">
            <Icon id="i-doc" />
            <span>PDF</span>
          </button>
          {canEdit && (
            <>
              <button className="btn fx-playbtn" aria-pressed={play} onClick={() => (setEd(false), setPlay(true))}>
                <Icon id="i-dice" />
                <span>En jeu</span>
              </button>
              <button className={"btn" + (ed ? " k" : "")} id="fxedit" onClick={() => setEd(!ed)}>
                <Icon id="i-edit" />
                <span>{ed ? "Terminer" : "Modifier la fiche"}</span>
              </button>
            </>
          )}
        </div>
      </div>
      {err && <p className="err">{err}</p>}
      {c.dead && (
        <div className="card pad dead-note" role="status">
          <b>✝ {name} est mort.</b> Sa fiche, son inventaire et ses notes restent consultables, mais plus rien n&apos;est modifiable.
        </div>
      )}
      {isMj && (
        <CharacterAdmin
          id={c.id}
          name={name}
          dead={c.dead === true}
          onStatus={(dead) => {
            setEd(false);
            setPlay(false);
            setC((x) => ({ ...x, dead }));
            router.refresh();
          }}
          onError={setErr}
        />
      )}

      <div className={"fx" + (ed ? " editing" : "") + (c.dead ? " is-dead" : "")} id="fx">
        {ed && isMj && (
          <div className="card pad fx-admin">
            <label className="field">
              Titre ou classe
              <input value={c.title} onChange={(e) => save({ title: e.target.value }, 700)} placeholder="ex. Chevalier déchu" />
            </label>
            <label className="field">
              Joueur
              <select className="in" value={c.player_id ?? ""} onChange={(e) => save({ player_id: e.target.value || null }, 0)}>
                <option value="">Aucun</option>
                {players.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.display_name}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              Histoire
              <select
                className="in"
                value={c.story_id ?? ""}
                onChange={(e) => save({ story_id: e.target.value || null, story_name: stories.find((s) => s.id === e.target.value)?.title ?? "" }, 0)}
              >
                <option value="">Aucune</option>
                {stories.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
        {ed && !isMj && (
          <label className="field card pad">
            Titre ou classe
            <input value={c.title} onChange={(e) => save({ title: e.target.value }, 700)} placeholder="ex. Chevalier déchu" />
          </label>
        )}

        <div className="fx-sec">
          <span>◆</span>Carte d&apos;identité
        </div>
        <div className="card fx-id">
          <div className="fx-photo">
            <div className="port">
              {c.portrait ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={mediaUrl(c.portrait)} alt={`Portrait de ${name}`} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
              ) : (
                <div style={{ height: "100%" }} dangerouslySetInnerHTML={{ __html: portraitSvg(c.id) }} />
              )}
            </div>
            <span>{name}</span>
            {ed && (
              <span className="port-btns">
                <button
                  className="btn sm port-btn"
                  type="button"
                  onClick={async () => {
                    const f = await pickFile();
                    if (f) setCropSrc(URL.createObjectURL(f));
                  }}
                >
                  <Icon id="i-img" />
                  Portrait
                </button>
                {c.portrait && (
                  <button className="btn sm port-btn" type="button" onClick={() => setCropSrc(mediaUrl(c.portrait))}>
                    Recadrer
                  </button>
                )}
              </span>
            )}
          </div>
          <div className="fx-grid">
            {field("Nom", "lastname")}
            {field("Prénom", "firstname")}
            {field("Date de naissance", "birth")}
            {field("Sexe", "sex")}
            {field("Type de magie", "magic")}
            {field("Religion", "religion")}
          </div>
        </div>

        <div className="fx-sec">
          <span>◆</span>Caractéristiques
        </div>
        <div className="card fx-car">
          {STATS.map(([n, col], i) => (
            <div key={n} className="fx-c" style={{ ["--c" as string]: col }}>
              <small>{n}</small>
              <span>
                <input
                  type="number"
                  min={0}
                  max={99}
                  value={c.stats[i] ?? 0}
                  readOnly={!ed}
                  aria-label={n}
                  onChange={(e) => {
                    const s = [...c.stats];
                    s[i] = Math.max(0, Math.min(99, +e.target.value || 0));
                    save({ stats: s });
                  }}
                />
              </span>
            </div>
          ))}
        </div>
        <div className="fx-mat-w">
          <table className="fx-mat">
            <thead>
              <tr>
                <th />
                {STATS.map(([n, col]) => (
                  <th key={n} style={{ ["--c" as string]: col }}>
                    {n}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {STATS.map(([rn, rc], i) => (
                <tr key={rn}>
                  <th style={{ ["--c" as string]: rc }}>{rn}</th>
                  {STATS.map(([cn, cc], j) => {
                    if (j < i) return <td key={cn} className="no" />;
                    const k = `${i}-${j}`,
                      on = c.exp.includes(k),
                      mod = skillMod(c.exp, i, j);
                    return (
                      <td key={cn} style={{ ["--c" as string]: cc }} className={on ? "xpon" : ""}>
                        <b>{SKILLS[i][j]}</b>
                        <i>{i === j ? `${rn} ×2` : `${rn} + ${cn}`}</i>
                        <em>{skillValue(c.stats, i, j, c.exp)}</em>
                        {on && <sup>+{EXP_BONUS}</sup>}
                        {mod !== 0 && !ed && (
                          <span className={"fx-mod " + (mod > 0 ? "up" : "down")} title={mod > 0 ? "Bonus" : "Malus"}>
                            {mod > 0 ? `+${mod}` : `−${-mod}`}
                          </span>
                        )}
                        {ed && (
                          <label className="fx-modin" title="Bonus (+) ou malus (−) pour cette case seulement">
                            ±
                            <input
                              type="number"
                              min={-99}
                              max={99}
                              defaultValue={mod || ""}
                              placeholder="0"
                              aria-label={`Bonus ou malus : ${SKILLS[i][j]}`}
                              onChange={(e) => {
                                const v = e.target.value === "" ? 0 : parseInt(e.target.value, 10);
                                if (!Number.isNaN(v)) save({ exp: withSkillMod(c.exp, i, j, Math.max(-99, Math.min(99, v))) });
                              }}
                            />
                          </label>
                        )}
                        <label className="xp">
                          <input
                            type="checkbox"
                            checked={on}
                            disabled={!canEdit}
                            onChange={(e) => save({ exp: e.target.checked ? [...c.exp, k] : c.exp.filter((x) => x !== k) }, 0)}
                          />
                          exp.
                        </label>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="fx-sec">
          <span>◆</span>Aptitudes
          <em className="fx-leg">
            <b className="p">Positive</b>
            <b className="n">Négative</b>
            <b className="c">Compétence</b>
          </em>
        </div>
        <div className="fx-apt">
          <ul id="fxapt">
            {c.aptitudes.length ? (
              c.aptitudes.map((a, i) => (
                <li key={i} className={`fx-note-pi ${a.k}`} style={{ ["--r" as string]: `${ROT[i % 5]}deg` }}>
                  {ed ? (
                    <textarea
                      className="fx-apt-name"
                      value={a.n}
                      rows={2}
                      maxLength={120}
                      aria-label="Nom de l'aptitude"
                      onChange={(e) => save({ aptitudes: c.aptitudes.map((x, j) => (j === i ? { ...x, n: e.target.value.replace(/\n/g, " ") } : x)) }, 800)}
                      onBlur={(e) => !e.target.value.trim() && save({ aptitudes: c.aptitudes.filter((_, j) => j !== i) }, 0)}
                    />
                  ) : (
                    <span>{a.n}</span>
                  )}
                  <button
                    type="button"
                    className={`fx-k ${a.k}`}
                    disabled={!ed}
                    onClick={() => save({ aptitudes: c.aptitudes.map((x, j) => (j === i ? { ...x, k: x.k === "p" ? "n" : x.k === "n" ? "c" : "p" } : x)) }, 0)}
                  >
                    {APT_LABEL[a.k] ?? "Positive"}
                  </button>
                  <button type="button" className="fx-x" aria-label="Retirer" onClick={() => save({ aptitudes: c.aptitudes.filter((_, j) => j !== i) }, 0)}>
                    ×
                  </button>
                </li>
              ))
            ) : (
              <li className="fx-empty">Aucune aptitude.</li>
            )}
          </ul>
          <form
            className="fx-add"
            onSubmit={(e) => {
              e.preventDefault();
              if (!aptName.trim()) return;
              save({ aptitudes: [...c.aptitudes, { n: aptName.trim(), k: aptKind }] }, 0);
              setAptName("");
            }}
          >
            <input value={aptName} onChange={(e) => setAptName(e.target.value)} placeholder="Nouvelle aptitude…" aria-label="Nouvelle aptitude" />
            <select value={aptKind} onChange={(e) => setAptKind(e.target.value as "p" | "n" | "c")} aria-label="Type">
              <option value="p">Positive</option>
              <option value="n">Négative</option>
              <option value="c">Compétence</option>
            </select>
            <button className="btn" type="submit">
              Ajouter
            </button>
          </form>
        </div>

        <div className="fx-sec">
          <span>◆</span>Santé
        </div>
        <div className="fx-2">
          {track("pv")}
          {track("mana")}
        </div>
        <div className="fx-2">
          {list("maladies", "Maladies", "y", "-1.2deg", "Ajouter une maladie…")}
          {list("maledictions", "Malédictions", "b", "1.4deg", "Ajouter une malédiction…")}
        </div>
        <p className="small muted fx-note">
          Les compétences se calculent seules à partir des caractéristiques. Cochez « exp. » quand une compétence gagne de l&apos;expérience (+{EXP_BONUS}). En
          séance, cliquez sur une case de vie ou de mana pour mettre à jour la valeur actuelle.
        </p>
      </div>

      {cropSrc && (
        <PortraitCropper
          src={cropSrc}
          onCancel={() => {
            if (cropSrc.startsWith("blob:")) URL.revokeObjectURL(cropSrc);
            setCropSrc(null);
          }}
          onDone={async (blob) => {
            const { path } = await uploadImage(new File([blob], "portrait.jpg", { type: "image/jpeg" }), `portraits/${c.id}`, 900);
            save({ portrait: path }, 0);
            if (cropSrc.startsWith("blob:")) URL.revokeObjectURL(cropSrc);
            setCropSrc(null);
            setTimeout(() => router.refresh(), 600);
          }}
        />
      )}
      <PrintSheet c={c} playerName={playerName} />
      {play && <PlayMode c={c} priv={canSeePrivate ? priv : null} inbox={isOwner} onClose={() => setPlay(false)} save={save} savePriv={savePriv} />}
    </>
  );
}

/* Ouvre l'impression du navigateur : « Enregistrer au format PDF ». Le titre devient le nom du fichier. */
function printSheet(name: string) {
  const prev = document.title;
  document.title = `Fiche - ${name}`;
  const restore = () => {
    document.title = prev;
    window.removeEventListener("afterprint", restore);
  };
  window.addEventListener("afterprint", restore);
  window.print();
}

/* Barre du maître du jeu : statut vivant / mort et suppression du personnage. */
function CharacterAdmin({ id, name, dead, onStatus, onError }: { id: string; name: string; dead: boolean; onStatus: (dead: boolean) => void; onError: (m: string) => void }) {
  const [busy, setBusy] = useState(false);
  const supabase = createClient();

  async function setDead(v: boolean) {
    const q = v
      ? `Déclarer ${name} mort ? Sa fiche, son inventaire et ses notes resteront consultables, mais plus rien ne sera modifiable (vous pourrez le ramener à la vie).`
      : `Ramener ${name} à la vie ? Sa fiche redeviendra modifiable.`;
    if (!confirm(q)) return;
    setBusy(true);
    const { error } = await supabase.from("characters").update({ dead: v }).eq("id", id);
    setBusy(false);
    if (error) return onError("Statut non enregistré : " + error.message);
    onError("");
    onStatus(v);
  }

  async function remove() {
    if (!confirm(`Supprimer définitivement ${name}, sa fiche et son inventaire ? Les notes de son joueur sont conservées. Cette action est irréversible.`)) return;
    setBusy(true);
    const { error } = await supabase.from("characters").delete().eq("id", id);
    if (error) {
      setBusy(false);
      return onError("Suppression impossible : " + error.message);
    }
    // Ménage des portraits importés (sans bloquer si cela échoue)
    const { data: files } = await supabase.storage.from("media").list(`portraits/${id}`);
    if (files?.length) await supabase.storage.from("media").remove(files.map((f) => `portraits/${id}/${f.name}`));
    window.location.assign("/personnages");
  }

  return (
    <div className="card pad mj-bar">
      <span className="small muted">Maître du jeu</span>
      <span>
        Statut : <span className={"badge" + (dead ? " k" : " b")}>{dead ? "✝ Mort" : "Vivant"}</span>
      </span>
      <button className="btn sm" disabled={busy} onClick={() => setDead(!dead)}>
        {dead ? "Ramener à la vie" : "Déclarer mort"}
      </button>
      <button className="btn g sm" style={{ color: "#8a1f1f" }} disabled={busy} onClick={remove}>
        Supprimer ce personnage
      </button>
    </div>
  );
}

/* ---------- Mode « En jeu » ---------- */
type PlayProps = {
  c: Character;
  priv: CharacterPrivate | null;
  /** Joueur du personnage : reçoit les images envoyées par le maître du jeu. */
  inbox: boolean;
  onClose: () => void;
  save: (p: Partial<Character>, delay?: number) => void;
  savePriv: (p: Partial<CharacterPrivate>) => void;
};

function PlayMode({ c, priv, inbox, onClose, save, savePriv }: PlayProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<"jauges" | "fiche" | "cartes">("jauges");
  const hold = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef({ c, priv });
  const close = useRef(onClose);
  useLayoutEffect(() => {
    latest.current = { c, priv };
    close.current = onClose;
  });

  const [fs, setFs] = useState(true);
  const [canFs] = useState(fsSupported); // monté seulement côté navigateur (après un clic)
  useEffect(() => {
    document.documentElement.classList.add("fxp-lock");
    enterFs(ref.current);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && close.current();
    const offFs = onFsChange(() => {
      const on = !!fsElement();
      setFs(on);
      if (!on && closeOnFsExit()) close.current();
    });
    document.addEventListener("keydown", esc);
    setTimeout(() => ref.current?.querySelector<HTMLElement>(".fxp-top .btn")?.focus(), 50);
    return () => {
      document.documentElement.classList.remove("fxp-lock");
      document.removeEventListener("keydown", esc);
      offFs();
      exitFs();
    };
  }, []);

  const step = (what: string, d: number) => {
    const { c, priv } = latest.current;
    if (what === "pv") save({ hp_cur: Math.max(0, Math.min(c.hp_max, c.hp_cur + d)) }, 500);
    else if (what === "mana") save({ mana_cur: Math.max(0, Math.min(c.mana_max, c.mana_cur + d)) }, 500);
    else if (priv) savePriv({ [what]: Math.max(0, (priv[what as CoinKey] ?? 0) + d) } as Partial<CharacterPrivate>);
    const v = ref.current?.querySelector(`[data-w="${what}"] .val`);
    if (v) {
      v.classList.remove("bump", "up", "dn");
      void (v as HTMLElement).offsetWidth;
      v.classList.add("bump", d < 0 ? "dn" : "up");
    }
  };
  const start = (what: string, d: number) => (e: React.PointerEvent) => {
    e.preventDefault();
    step(what, d);
    let n = 0;
    const rep = () => {
      step(what, d);
      n++;
      hold.current = setTimeout(rep, n > 8 ? 60 : 120);
    };
    hold.current = setTimeout(rep, 420);
  };
  const stop = () => hold.current && clearTimeout(hold.current);

  const gauge = (t: "pv" | "mana") => {
    const v = t === "pv" ? c.hp_cur : c.mana_cur,
      mx = t === "pv" ? c.hp_max : c.mana_max;
    const label = t === "pv" ? "point de vie" : "point de mana";
    return (
      <div className={`fxp-g ${t}` + (mx && v / mx <= 0.25 ? " low" : "")} data-w={t}>
        <div className="fxp-h">
          <h4>{t === "pv" ? "♥ Vie" : "✦ Mana"}</h4>
          <span className="fxp-max">
            max <b>{mx}</b>
          </span>
        </div>
        <div className="fxp-row">
          {/* eslint-disable-next-line react-hooks/refs -- les gestionnaires lisent les refs au clic, pas pendant le rendu */}
          <button type="button" className="fxp-b" data-s="-1" disabled={v <= 0} aria-label={`Retirer un ${label}`} onPointerDown={start(t, -1)} onPointerUp={stop} onPointerLeave={stop} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), step(t, -1))}>
            −
          </button>
          <div className="fxp-v">
            <b className="val">{v}</b>
            <small>/ {mx}</small>
          </div>
          <button type="button" className="fxp-b" data-s="1" disabled={v >= mx} aria-label={`Ajouter un ${label}`} onPointerDown={start(t, 1)} onPointerUp={stop} onPointerLeave={stop} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), step(t, 1))}>
            +
          </button>
        </div>
        <div className="fxp-bar">
          <em style={{ width: `${mx ? (v / mx) * 100 : 0}%` }} />
        </div>
      </div>
    );
  };

  const gPv = gauge("pv");
  const gMana = gauge("mana");
  return createPortal(
    <div className={"fxp fs" + (view !== "jauges" ? " fxp-sheet" : "")} ref={ref} role="dialog" aria-modal="true" aria-label={`En jeu : ${fullName(c)}`}>
      <div className="fxp-top">
        <div>
          <small>En jeu · Jamila</small>
          <h2>{fullName(c)}</h2>
        </div>
        <div className="fxp-acts">
          {view !== "jauges" && (
            <button type="button" className="btn fxp-view" onClick={() => setView("jauges")}>
              <Icon id="i-dice" />
              <span>Vie, mana et bourse</span>
            </button>
          )}
          {view !== "fiche" && (
            <button type="button" className="btn fxp-view" onClick={() => setView("fiche")}>
              <Icon id="i-doc" />
              <span>Compétences et aptitudes</span>
            </button>
          )}
          {view !== "cartes" && (
            <button type="button" className="btn fxp-view" onClick={() => setView("cartes")}>
              <Icon id="i-map" />
              <span>Cartes</span>
            </button>
          )}
          {!fs && canFs && (
            <button type="button" className="btn fxp-fsbtn" onClick={() => enterFs(ref.current)} title="Repasser en plein écran">
              <Icon id="i-expand" />
              <span>Plein écran</span>
            </button>
          )}
          <button type="button" className="btn" onClick={onClose}>
            <Icon id="i-x" />
            <span>Quitter le mode jeu</span>
          </button>
        </div>
      </div>
      {view === "fiche" && <PlaySheet c={c} />}
      {view === "cartes" && <MapGallery />}
      {view === "jauges" && gPv}
      {view === "jauges" && gMana}
      {view === "jauges" && priv && (
        <div className="fxp-purse">
          <h4>Bourse</h4>
          <div className="fxp-coins">
            {COINS.map((k) => (
              <div key={k.k} className="fxp-coin" data-w={k.k}>
                <CoinIcon svg={k.svg} />
                <span>{k.n}</span>
                <div className="fxp-row sm">
                  <button type="button" className="fxp-b" data-s="-1" disabled={priv[k.k] <= 0} aria-label={`Retirer un ${k.n}`} onPointerDown={start(k.k, -1)} onPointerUp={stop} onPointerLeave={stop}>
                    −
                  </button>
                  <CoinInput value={priv[k.k]} label={`Nombre de ${k.n.toLowerCase()}`} onChange={(v) => savePriv({ [k.k]: v } as Partial<CharacterPrivate>)} />
                  <button type="button" className="fxp-b" data-s="1" aria-label={`Ajouter un ${k.n}`} onPointerDown={start(k.k, 1)} onPointerUp={stop} onPointerLeave={stop}>
                    +
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      {view === "jauges" && <p className="fxp-tip">Maintenez un bouton appuyé pour aller plus vite. Les changements sont enregistrés dans la fiche et dans l&apos;inventaire.</p>}
      {inbox && <ImageInbox characterId={c.id} />}
    </div>,
    document.body,
  );
}

/** Montant de la bourse en mode jeu : se modifie aux boutons + et −, ou en tapant directement un nombre. */
function CoinInput({ value, label, onChange }: { value: number; label: string; onChange: (v: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      className="val fxp-coinin"
      type="text"
      inputMode="numeric"
      pattern="[0-9]*"
      aria-label={label}
      value={draft ?? String(value)}
      onFocus={(e) => {
        setDraft(String(value));
        e.currentTarget.select();
      }}
      onChange={(e) => {
        const t = e.target.value.replace(/[^0-9]/g, "").slice(0, 7);
        setDraft(t);
        if (t !== "") onChange(parseInt(t, 10));
      }}
      onBlur={() => setDraft(null)}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
    />
  );
}

/** Vue « Compétences et aptitudes » du mode jeu : lecture seule, grands chiffres. */
export function PlaySheet({ c }: { c: Character }) {
  return (
    <div className="fxp-alt">
      <div className="fxp-stats">
        {STATS.map(([n, col], i) => (
          <div key={n} style={{ ["--c" as string]: col }}>
            <b>{c.stats[i] ?? 0}</b>
            <small>{n}</small>
          </div>
        ))}
      </div>
      <div className="fxp-skills">
        {STATS.map(([rn], i) =>
          STATS.map(([, cc], j) => {
            if (j < i) return null;
            const on = c.exp.includes(`${i}-${j}`);
            const mod = skillMod(c.exp, i, j);
            return (
              <div key={`${i}-${j}`} className={"fxp-sk" + (on ? " xp" : "")} style={{ ["--c" as string]: cc, ["--r" as string]: STATS[i][1], gridColumn: j + 1, gridRow: i + 1 }} title={i === j ? `${rn} ×2` : `${rn} + ${STATS[j][0]}`}>
                <span>{SKILLS[i][j]}</span>
                <b>{skillValue(c.stats, i, j, c.exp)}</b>
                <em>
                  {on && `exp. +${EXP_BONUS}`}
                  {mod !== 0 && <i className={mod > 0 ? "up" : "down"}>{mod > 0 ? `+${mod}` : `−${-mod}`}</i>}
                </em>
              </div>
            );
          }),
        )}
      </div>
      <div className="fxp-apts">
        {(
          [
            ["p", "Positives"],
            ["n", "Négatives"],
            ["c", "Compétences"],
          ] as const
        ).map(([k, t]) => {
          const list = c.aptitudes.filter((a) => a.k === k);
          return (
            <div key={k} className={"fxp-apt " + k}>
              <h4>{t}</h4>
              {list.length ? (
                <ul>
                  {list.map((a, i) => (
                    <li key={i}>{a.n}</li>
                  ))}
                </ul>
              ) : (
                <p>Aucune</p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
