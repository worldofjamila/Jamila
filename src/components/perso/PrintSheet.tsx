/* Fiche imprimable (PDF) : une page A4, invisible à l'écran. */
import { portraitSvg } from "@/components/Art";
import { fullName, mediaUrl } from "@/lib/media";
import { EXP_BONUS, SKILLS, STATS, skillMod, skillValue } from "@/lib/skills";
import type { Character } from "@/lib/types";

const Flourish = () => (
  <svg className="ps-fl" viewBox="0 0 120 10" aria-hidden="true">
    <path d="M0 5h50M70 5h50" stroke="currentColor" strokeWidth=".8" />
    <path d="M60 1l4 4-4 4-4-4z" fill="#95B1C6" stroke="#141414" strokeWidth=".8" />
    <circle cx="48" cy="5" r="1.3" />
    <circle cx="72" cy="5" r="1.3" />
  </svg>
);

const Corner = ({ c }: { c: string }) => (
  <svg className={`ps-co ${c}`} viewBox="0 0 40 40" aria-hidden="true">
    <path d="M2 38V8q0-6 6-6h30" fill="none" stroke="#5c4320" strokeWidth="1.2" />
    <path d="M7 38V13q0-6 6-6h25" fill="none" stroke="#5c4320" strokeWidth=".5" />
    <path d="M2 2l7 7" stroke="#5c4320" strokeWidth=".8" />
    <circle cx="10" cy="10" r="2.2" fill="#95B1C6" stroke="#141414" strokeWidth=".6" />
  </svg>
);

function Track({ label, cur, max, kind }: { label: string; cur: number; max: number; kind: "pv" | "mana" }) {
  const n = Math.max(0, Math.min(max, 60));
  return (
    <div className={`ps-trk ${kind}`}>
      <div className="ps-trk-h">
        <span>{label}</span>
        <b>
          {cur}
          <small> / {max}</small>
        </b>
      </div>
      <div className="ps-boxes">
        {Array.from({ length: n }, (_, i) => (
          <i key={i} className={i < cur ? "on" : ""} />
        ))}
      </div>
    </div>
  );
}

export function PrintSheet({ c, playerName }: { c: Character; playerName: string }) {
  const name = fullName(c);
  const ident: [string, string][] = [
    ["Nom", c.lastname],
    ["Prénom", c.firstname],
    ["Naissance", c.birth],
    ["Sexe", c.sex],
    ["Magie", c.magic],
    ["Religion", c.religion],
  ];
  const pos = c.aptitudes.filter((a) => a.k === "p");
  const neg = c.aptitudes.filter((a) => a.k === "n");
  const comp = c.aptitudes.filter((a) => a.k === "c");
  const today = new Date().toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });

  return (
    <article className="psheet" aria-hidden="true">
      <Corner c="tl" />
      <Corner c="tr" />
      <Corner c="bl" />
      <Corner c="br" />

      <header className="ps-head">
        <div className="ps-port">
          {c.portrait ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={mediaUrl(c.portrait)} alt="" />
          ) : (
            <div dangerouslySetInnerHTML={{ __html: portraitSvg(c.id) }} />
          )}
        </div>
        <div className="ps-title">
          <div className="ps-kicker">Jamila · Fiche de personnage</div>
          <h1>{name}</h1>
          <Flourish />
          <p>{[c.title, c.story_name && `« ${c.story_name} »`, playerName && `joué par ${playerName}`].filter(Boolean).join(" · ")}</p>
          <dl className="ps-id">
            {ident.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v || "—"}</dd>
              </div>
            ))}
          </dl>
        </div>
      </header>

      <section className="ps-sec">
        <h2>
          <span>◆</span>Caractéristiques
        </h2>
        <div className="ps-stats">
          {STATS.map(([n, col], i) => (
            <div key={n} style={{ ["--c" as string]: col }}>
              <b>{c.stats[i] ?? 0}</b>
              <small>{n}</small>
            </div>
          ))}
        </div>
      </section>

      <section className="ps-sec">
        <h2>
          <span>◆</span>Compétences <em>caractéristique + caractéristique · exp. cochée : +{EXP_BONUS}</em>
        </h2>
        <table className="ps-mat">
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
                  const on = c.exp.includes(`${i}-${j}`);
                  const mod = skillMod(c.exp, i, j);
                  return (
                    <td key={cn} style={{ ["--c" as string]: cc }} className={on ? "xp" : ""}>
                      <span>{SKILLS[i][j]}</span>
                      <b>{skillValue(c.stats, i, j, c.exp)}</b>
                      <em className={"ps-xp" + (on ? " on" : "")}>
                        <i>{on ? "✓" : ""}</i>exp.{on && ` +${EXP_BONUS}`}
                        {mod !== 0 && <span className={"ps-mod " + (mod > 0 ? "up" : "down")}>{mod > 0 ? `+${mod}` : `−${-mod}`}</span>}
                      </em>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <div className="ps-cols">
        <section className="ps-sec">
          <h2>
            <span>◆</span>Santé
          </h2>
          <Track label="Points de vie" cur={c.hp_cur} max={c.hp_max} kind="pv" />
          <Track label="Mana" cur={c.mana_cur} max={c.mana_max} kind="mana" />
          <div className="ps-ills">
            <div>
              <h3>Maladies</h3>
              {c.maladies.length ? <ul>{c.maladies.map((m, i) => <li key={i}>{m}</li>)}</ul> : <p className="ps-none">Aucune</p>}
            </div>
            <div>
              <h3>Malédictions</h3>
              {c.maledictions.length ? <ul>{c.maledictions.map((m, i) => <li key={i}>{m}</li>)}</ul> : <p className="ps-none">Aucune</p>}
            </div>
          </div>
        </section>

        <section className="ps-sec">
          <h2>
            <span>◆</span>Aptitudes
          </h2>
          <div className="ps-apts">
            <div className="p">
              <h3>Positives</h3>
              {pos.length ? <ul>{pos.map((a, i) => <li key={i}>{a.n}</li>)}</ul> : <p className="ps-none">Aucune</p>}
            </div>
            <div className="n">
              <h3>Négatives</h3>
              {neg.length ? <ul>{neg.map((a, i) => <li key={i}>{a.n}</li>)}</ul> : <p className="ps-none">Aucune</p>}
            </div>
            <div className="c">
              <h3>Compétences</h3>
              {comp.length ? <ul>{comp.map((a, i) => <li key={i}>{a.n}</li>)}</ul> : <p className="ps-none">Aucune</p>}
            </div>
          </div>
        </section>
      </div>

      <footer className="ps-foot">
        <span>worldofjamila.com</span>
        <Flourish />
        <span>Fiche éditée le {today}</span>
      </footer>
    </article>
  );
}
