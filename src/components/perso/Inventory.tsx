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

  // Réorganisation : on attrape la poignée ⠿ d'une ligne et on la glisse (souris ou doigt), ou flèches ↑ ↓ au clavier.
  const body = useRef<HTMLTableSectionElement>(null);
  const [drag, setDrag] = useState<{ from: number; to: number } | null>(null);
  const shown = drag ? moveItem(p.inventory, drag.from, drag.to) : p.inventory;
  const ids = p.inventory.map((_, i) => i);
  const order = drag ? moveItem(ids, drag.from, drag.to) : ids;

  function moveTo(from: number, to: number) {
    if (to < 0 || to >= p.inventory.length) return;
    setInv(moveItem(p.inventory, from, to), 0);
    requestAnimationFrame(() => body.current?.querySelectorAll<HTMLButtonElement>(".grip")[to]?.focus());
  }
  function gripDown(e: React.PointerEvent<HTMLButtonElement>, i: number) {
    if (readOnly || e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({ from: i, to: i });
  }
  function gripMove(e: React.PointerEvent) {
    if (!drag || !body.current) return;
    const rows = [...body.current.rows];
    if (!rows.length) return;
    let to = drag.to;
    rows.forEach((r, k) => {
      const b = r.getBoundingClientRect();
      if (e.clientY >= b.top && e.clientY <= b.bottom) to = k;
    });
    if (e.clientY < rows[0].getBoundingClientRect().top) to = 0;
    if (e.clientY > rows[rows.length - 1].getBoundingClientRect().bottom) to = rows.length - 1;
    if (to !== drag.to) setDrag({ ...drag, to });
  }
  function gripUp() {
    if (!drag) return;
    setDrag(null);
    if (drag.from !== drag.to) setInv(moveItem(p.inventory, drag.from, drag.to), 0);
  }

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
            {p.inventory.length} objet{p.inventory.length > 1 ? "s" : ""}
            {!readOnly && p.inventory.length > 1 && (
              <button type="button" className="btn g sm" title="Ranger les objets par ordre alphabétique" onClick={() => setInv([...p.inventory].sort((a, b) => a.n.localeCompare(b.n, "fr", { sensitivity: "base" })), 0)}>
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
          <tbody ref={body}>
            {shown.map((it, i) => (
              <tr key={order[i]} className={drag?.to === i ? "dragging" : undefined}>
                <td>
                  <div className="invname">
                    {!readOnly && (
                      <button
                        type="button"
                        className="grip"
                        title="Glisser pour déplacer (ou flèches ↑ ↓)"
                        aria-label={`Déplacer ${it.n || "l'objet"} (flèches haut et bas)`}
                        onPointerDown={(e) => gripDown(e, i)}
                        onPointerMove={gripMove}
                        onPointerUp={gripUp}
                        onPointerCancel={() => setDrag(null)}
                        onKeyDown={(e) => {
                          if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
                          e.preventDefault();
                          moveTo(i, i + (e.key === "ArrowUp" ? -1 : 1));
                        }}
                      >
                        ⠿
                      </button>
                    )}
                    <input
                      className="in"
                      value={it.n}
                      aria-label="Nom"
                      readOnly={readOnly}
                      onChange={(e) => setInv(p.inventory.map((x, j) => (j === i ? { ...x, n: e.target.value } : x)), 800)}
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
                        setInv(q <= 0 ? p.inventory.filter((_, j) => j !== i) : p.inventory.map((x, j) => (j === i ? { ...x, q } : x)));
                      }}
                    >
                      −
                    </button>
                    <b>{it.q}</b>
                    <button type="button" aria-label="Ajouter un" onClick={() => setInv(p.inventory.map((x, j) => (j === i ? { ...x, q: x.q + 1 } : x)))}>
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
                    onChange={(e) => setInv(p.inventory.map((x, j) => (j === i ? { ...x, d: e.target.value } : x)), 800)}
                  />
                </td>
                <td>
                  <button type="button" className="btn g sm del" aria-label="Supprimer" onClick={() => setInv(p.inventory.filter((_, j) => j !== i), 0)}>
                    ✕
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {p.inventory.length === 0 && <p className="small muted">Le sac est vide.</p>}
        <form
          className="invadd"
          onSubmit={(e) => {
            e.preventDefault();
            const f = e.currentTarget;
            const n = (f.elements.namedItem("n") as HTMLInputElement).value.trim();
            const q = Math.max(1, +(f.elements.namedItem("q") as HTMLInputElement).value || 1);
            if (!n) return;
            setInv([...p.inventory, { n, q, d: "" }], 0);
            f.reset();
          }}
        >
          <input name="n" placeholder="Nouvel objet…" aria-label="Nom de l'objet" required />
          <input name="q" type="number" min={1} defaultValue={1} aria-label="Quantité" />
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

/** Déplace l'élément d'index « from » à l'index « to ». */
function moveItem<T>(list: T[], from: number, to: number): T[] {
  const out = [...list];
  const [x] = out.splice(from, 1);
  out.splice(to, 0, x);
  return out;
}
