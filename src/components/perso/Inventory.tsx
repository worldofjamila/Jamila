"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { COINS, CoinIcon, type CoinKey } from "@/components/perso/coins";
import { de, fullName } from "@/lib/media";
import { createClient } from "@/lib/supabase/client";
import type { Character, CharacterPrivate, InventoryItem } from "@/lib/types";

type Props = { c: Character; priv: CharacterPrivate; isMj: boolean; playerName: string; readOnly?: boolean };

export function Inventory({ c, priv: p0, isMj, playerName, readOnly = false }: Props) {
  const [p, setP] = useState(p0);
  const [err, setErr] = useState("");
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const supabase = createClient();
  const name = fullName(c);

  function save(patch: Partial<CharacterPrivate>, delay = 400) {
    if (readOnly) return;
    setP((x) => ({ ...x, ...patch }));
    const key = Object.keys(patch).join(",");
    clearTimeout(timers.current[key]);
    timers.current[key] = setTimeout(async () => {
      const { error } = await supabase.from("character_private").update(patch).eq("character_id", c.id);
      setErr(error ? "Non enregistré : " + error.message : "");
    }, delay);
  }
  const setInv = (inventory: InventoryItem[], delay = 400) => save({ inventory }, delay);

  // Poches : une ligne « poche » ({ k: "poche" }) dans la liste ; les objets qui la suivent sont dedans.
  // Les objets placés avant la première poche sont « sur soi ».
  const inv = p.inventory;
  const items = inv.filter((x) => !isPocket(x));
  const pockets = inv.map((x, i) => (isPocket(x) ? i : -1)).filter((i) => i >= 0);
  const [closed, setClosed] = useState<Set<string>>(new Set());
  const [target, setTarget] = useState(-1); // poche où ajouter les nouveaux objets (index de sa ligne, -1 : sur soi)
  const pocketOf = (i: number) => {
    for (let k = i - 1; k >= 0; k--) if (isPocket(inv[k])) return k;
    return -1;
  };
  const hidden = (i: number) => !isPocket(inv[i]) && pocketOf(i) >= 0 && closed.has(inv[pocketOf(i)].n);
  const pocketCount = (i: number) => {
    let n = 0;
    for (let k = i + 1; k < inv.length && !isPocket(inv[k]); k++) n++;
    return n;
  };

  function addPocket() {
    let n = "Nouvelle poche";
    for (let k = 2; inv.some((x) => isPocket(x) && x.n === n); k++) n = `Nouvelle poche ${k}`;
    setInv([...inv, { n, q: 0, d: "", k: "poche" }], 0);
    requestAnimationFrame(() => {
      const all = body.current?.querySelectorAll<HTMLInputElement>("tr.poche input");
      const el = all?.[all.length - 1];
      el?.focus();
      el?.select();
    });
  }
  function removePocket(i: number) {
    // La poche disparaît, ses objets restent (ils rejoignent la poche du dessus, ou « sur soi »).
    setInv(inv.filter((_, j) => j !== i), 0);
    setTarget(-1);
  }
  function sortAll() {
    // Tri alphabétique à l'intérieur de chaque poche ; l'ordre des poches ne change pas.
    const out: InventoryItem[] = [];
    let group: InventoryItem[] = [];
    const flush = () => out.push(...group.sort((a, b) => a.n.localeCompare(b.n, "fr", { sensitivity: "base" })));
    for (const x of inv) {
      if (isPocket(x)) {
        flush();
        group = [];
        out.push(x);
      } else group.push(x);
    }
    flush();
    setInv(out, 0);
  }

  // Réorganisation : on attrape la poignée ⠿ d'une ligne et on la glisse (souris ou doigt), ou flèches ↑ ↓ au clavier.
  // Une poche se déplace avec tout son contenu ; un objet glissé sous une poche y entre.
  const body = useRef<HTMLTableSectionElement>(null);
  const [drag, setDrag] = useState<{ from: number; at: number } | null>(null);
  const span = drag ? unitEnd(inv, drag.from) : 0;

  function moveTo(i: number, dir: -1 | 1) {
    const end = unitEnd(inv, i);
    let at: number;
    if (isPocket(inv[i])) {
      if (dir < 0) {
        if (i === 0) return;
        at = pocketOf(i);
        if (at < 0) return; // déjà la première poche : elle reste sous les objets « sur soi »
      } else {
        if (end >= inv.length) return;
        at = unitEnd(inv, end);
      }
    } else {
      if (dir < 0 ? i === 0 : end >= inv.length) return;
      at = dir < 0 ? i - 1 : i + 2;
    }
    const next = moveRange(inv, i, end, at);
    setInv(next, 0);
    const ni = next.indexOf(inv[i]);
    requestAnimationFrame(() => body.current?.querySelector<HTMLButtonElement>(`tr[data-i="${ni}"] .grip`)?.focus());
  }
  function gripDown(e: React.PointerEvent<HTMLButtonElement>, i: number) {
    if (readOnly || e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({ from: i, at: i });
  }
  function gripMove(e: React.PointerEvent) {
    if (!drag || !body.current) return;
    const rows = [...body.current.querySelectorAll<HTMLTableRowElement>("tr[data-i], tr[data-sursoi]")];
    if (!rows.length) return;
    let at = drag.at;
    for (const r of rows) {
      const b = r.getBoundingClientRect();
      if (e.clientY >= b.top && e.clientY <= b.bottom && r.dataset.i === undefined) at = 0;
      else if (e.clientY >= b.top && e.clientY <= b.bottom) {
        const k = +r.dataset.i!;
        // Sur une poche fermée ou dans la moitié basse d'une poche : on dépose dedans (juste sous son titre).
        at = e.clientY > b.top + b.height / 2 ? (isPocket(inv[k]) && closed.has(inv[k].n) ? unitEnd(inv, k) : k + 1) : k;
      }
    }
    if (e.clientY < rows[0].getBoundingClientRect().top) at = 0;
    if (e.clientY > rows[rows.length - 1].getBoundingClientRect().bottom) at = inv.length;
    // Une poche ne peut se poser qu'entre deux poches (pas au milieu d'une autre).
    if (isPocket(inv[drag.from])) while (at < inv.length && !isPocket(inv[at])) at++;
    if (at !== drag.at) setDrag({ ...drag, at });
  }
  function gripUp() {
    if (!drag) return;
    setDrag(null);
    const end = unitEnd(inv, drag.from);
    if (drag.at < drag.from || drag.at > end) setInv(moveRange(inv, drag.from, end, drag.at), 0);
  }
  const dropCls = (i: number) => {
    if (!drag || (drag.at >= drag.from && drag.at <= drag.from + span)) return "";
    if (drag.at === i) return i === 0 && isPocket(inv[0]) ? "" : " drop-above";
    // Dépôt tout en bas : trait sous la dernière ligne visible.
    if (drag.at === inv.length && i === inv.length - 1) return " drop-below";
    return "";
  };

  const grip = (i: number, label: string) =>
    !readOnly && (
      <button
        type="button"
        className="grip"
        title="Glisser pour déplacer (ou flèches ↑ ↓)"
        aria-label={`Déplacer ${label} (flèches haut et bas)`}
        onPointerDown={(e) => gripDown(e, i)}
        onPointerMove={gripMove}
        onPointerUp={gripUp}
        onPointerCancel={() => setDrag(null)}
        onKeyDown={(e) => {
          if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
          e.preventDefault();
          moveTo(i, e.key === "ArrowUp" ? -1 : 1);
        }}
      >
        ⠿
      </button>
    );

  return (
    <>
      <div className="crumb">
        Personnages{c.story_name ? ` / ${c.story_name}` : ""} / {name} / <b>Inventaire</b>
      </div>
      <div className="ph">
        <div>
          <h2>Inventaire {de(c.firstname || name)}</h2>
          <p className="lock">
            <Icon id="i-lock" />
            <span>
              {readOnly
                ? `Personnage mort : inventaire consultable par ${playerName || "le joueur"} et le maître du jeu, mais plus modifiable.`
                : `Privé : visible et modifiable par ${playerName || "le joueur"} et le maître du jeu.`}
            </span>
          </p>
        </div>
        <div className="acts">
          <div className="tabs">
            <Link href={`/personnages/${c.id}`}>Fiche</Link>
            <Link href={`/personnages/${c.id}/notes`}>Notes</Link>
            <a className="on">Inventaire</a>
          </div>
        </div>
      </div>
      {err && <p className="err">{err}</p>}
      <div className={"card pad bourse" + (readOnly ? " inv-ro" : "")}>
        <h3>Bourse</h3>
        <div className="coins">
          {COINS.map((k) => (
            <label key={k.k} className={`coin ${k.cls}`}>
              <CoinIcon svg={k.svg} />
              <input
                type="number"
                min={0}
                value={p[k.k as CoinKey]}
                aria-label={k.aria}
                readOnly={readOnly}
                onChange={(e) => save({ [k.k]: Math.max(0, Math.floor(+e.target.value || 0)) } as Partial<CharacterPrivate>)}
              />
              <span>{k.n.toLowerCase()}</span>
            </label>
          ))}
        </div>
      </div>
      <div className={"card pad invlist" + (readOnly ? " inv-ro" : "")}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <h3>Inventaire</h3>
          <span className="small muted invcount">
            {items.length} objet{items.length > 1 ? "s" : ""}
            {pockets.length > 0 && ` · ${pockets.length} poche${pockets.length > 1 ? "s" : ""}`}
            {!readOnly && (
              <button type="button" className="btn g sm" title="Créer une poche pour ranger des objets" onClick={addPocket}>
                + Poche
              </button>
            )}
            {!readOnly && items.length > 1 && (
              <button type="button" className="btn g sm" title="Ranger les objets par ordre alphabétique dans chaque poche" onClick={sortAll}>
                Trier A → Z
              </button>
            )}
          </span>
        </div>
        <table className="inv">
          <thead>
            <tr>
              <th>Objet</th>
              <th>Qté</th>
              <th>Notes</th>
              <th />
            </tr>
          </thead>
          <tbody ref={body} className={drag ? "dragging-on" : undefined}>
            {pockets.length > 0 && (
              <tr className={"poche sursoi" + (drag && drag.at === 0 && pockets[0] === 0 ? " drop-below" : "")} data-sursoi="">
                <td colSpan={4}>
                  Sur soi{pockets[0] === 0 && <span className="pcount"> · rien (glissez un objet ici pour le sortir des poches)</span>}
                </td>
              </tr>
            )}
            {inv.map((it, i) => {
              const moving = !!drag && i >= drag.from && i < drag.from + span;
              if (isPocket(it)) {
                const open = !closed.has(it.n);
                const n = pocketCount(i);
                return (
                  <tr key={i} data-i={i} className={"poche" + (moving ? " dragging" : "") + dropCls(i)}>
                    <td colSpan={4}>
                      <div className="invname">
                        {grip(i, `la poche ${it.n}`)}
                        <button
                          type="button"
                          className="ptoggle"
                          aria-expanded={open}
                          title={open ? "Fermer la poche" : "Ouvrir la poche"}
                          onClick={() =>
                            setClosed((s) => {
                              const x = new Set(s);
                              if (open) x.add(it.n);
                              else x.delete(it.n);
                              return x;
                            })
                          }
                        >
                          {open ? "▾" : "▸"}
                        </button>
                        <input
                          className="in"
                          value={it.n}
                          aria-label="Nom de la poche"
                          readOnly={readOnly}
                          onChange={(e) => setInv(inv.map((x, j) => (j === i ? { ...x, n: e.target.value } : x)), 800)}
                        />
                        <span className="pcount">
                          {n} objet{n > 1 ? "s" : ""}
                        </span>
                        {!readOnly && (
                          <button type="button" className="btn g sm del" aria-label={`Supprimer la poche ${it.n}`} title="Supprimer la poche (les objets restent dans l'inventaire)" onClick={() => removePocket(i)}>
                            ✕
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              }
              if (hidden(i)) return null;
              return (
                <tr key={i} data-i={i} className={(pocketOf(i) >= 0 ? "inpoche" : "") + (moving ? " dragging" : "") + dropCls(i)}>
                  <td>
                    <div className="invname">
                      {grip(i, it.n || "l'objet")}
                      <input
                        className="in"
                        value={it.n}
                        aria-label="Nom"
                        readOnly={readOnly}
                        onChange={(e) => setInv(inv.map((x, j) => (j === i ? { ...x, n: e.target.value } : x)), 800)}
                      />
                    </div>
                  </td>
                  <td>
                    <div className="qty">
                      <button
                        type="button"
                        aria-label="Retirer un"
                        onClick={() => {
                          const q = it.q - 1;
                          setInv(q <= 0 ? inv.filter((_, j) => j !== i) : inv.map((x, j) => (j === i ? { ...x, q } : x)));
                        }}
                      >
                        −
                      </button>
                      <b>{it.q}</b>
                      <button type="button" aria-label="Ajouter un" onClick={() => setInv(inv.map((x, j) => (j === i ? { ...x, q: x.q + 1 } : x)))}>
                        +
                      </button>
                    </div>
                  </td>
                  <td>
                    <input
                      className="in"
                      value={it.d}
                      placeholder="—"
                      aria-label="Notes"
                      readOnly={readOnly}
                      onChange={(e) => setInv(inv.map((x, j) => (j === i ? { ...x, d: e.target.value } : x)), 800)}
                    />
                  </td>
                  <td>
                    <button type="button" className="btn g sm del" aria-label="Supprimer" onClick={() => setInv(inv.filter((_, j) => j !== i), 0)}>
                      ✕
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {items.length === 0 && <p className="small muted">Le sac est vide.</p>}
        <form
          className={"invadd" + (pockets.length ? " has-pockets" : "")}
          onSubmit={(e) => {
            e.preventDefault();
            const f = e.currentTarget;
            const n = (f.elements.namedItem("n") as HTMLInputElement).value.trim();
            const q = Math.max(1, +(f.elements.namedItem("q") as HTMLInputElement).value || 1);
            if (!n) return;
            // Ajout à la fin de la poche choisie (ou à la fin des objets « sur soi »).
            const t = isPocket(inv[target]) ? target : -1;
            const at = t >= 0 ? unitEnd(inv, t) : pockets.length ? pockets[0] : inv.length;
            setInv([...inv.slice(0, at), { n, q, d: "" }, ...inv.slice(at)], 0);
            if (t >= 0) setClosed((s) => (s.has(inv[t].n) ? new Set([...s].filter((x) => x !== inv[t].n)) : s));
            f.reset();
          }}
        >
          <input name="n" placeholder="Nouvel objet…" aria-label="Nom de l'objet" required />
          <input name="q" type="number" min={1} defaultValue={1} aria-label="Quantité" />
          {pockets.length > 0 && (
            <select className="in" aria-label="Ranger dans" value={isPocket(inv[target]) ? target : -1} onChange={(e) => setTarget(+e.target.value)}>
              <option value={-1}>Sur soi</option>
              {pockets.map((i) => (
                <option key={i} value={i}>
                  {inv[i].n || "Poche sans nom"}
                </option>
              ))}
            </select>
          )}
          <button className="btn sm p" type="submit">
            <Icon id="i-plus" />
            Ajouter
          </button>
        </form>
      </div>
      {isMj && !readOnly && (
        <p className="small muted mjnote">
          En tant que maître du jeu, vous pouvez aussi donner ou retirer des objets : le joueur verra la modification à sa prochaine visite.
        </p>
      )}
    </>
  );
}

/** Ligne « poche » de l'inventaire (titre sous lequel on range des objets). */
function isPocket(x: InventoryItem | undefined) {
  return x?.k === "poche";
}

/** Fin (exclue) du bloc qui commence en i : l'objet seul, ou la poche et tout son contenu. */
function unitEnd(list: InventoryItem[], i: number) {
  if (!isPocket(list[i])) return i + 1;
  let j = i + 1;
  while (j < list.length && !isPocket(list[j])) j++;
  return j;
}

/** Déplace les lignes [from, end) pour les insérer avant l'index « at » de la liste d'origine. */
function moveRange<T>(list: T[], from: number, end: number, at: number): T[] {
  if (at >= from && at <= end) return list;
  const block = list.slice(from, end);
  const rest = [...list.slice(0, from), ...list.slice(end)];
  const pos = at > end ? at - (end - from) : at;
  return [...rest.slice(0, pos), ...block, ...rest.slice(pos)];
}
