"use client";
/* Carte interactive à niveaux : monde → nation → région → ville… (autant de niveaux que voulu).
   Survol d'une zone : fiche. Clic : la caméra plonge dans la zone et sa carte détaillée apparaît.
   + / − et la molette zooment, on se déplace en glissant. Le MJ peut tout modifier. */
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { createClient } from "@/lib/supabase/client";
import { mediaUrl } from "@/lib/media";
import { pickFile, uploadImage } from "@/lib/upload";
import type { MapRow, Zone } from "@/lib/types";
import { CarteCachee } from "@/components/CarteCachee";

const VW = 1600;
// Jeu de piste : une image subliminale apparaît une fraction de seconde à l'arrivée sur la carte de Kidda.
const BRUME = "/tex/brume.webp";
const isKidda = (m: MapRow | null) => m?.name.trim().toLowerCase() === "kidda";

type Props = { initial: MapRow[]; pages: { slug: string; title: string }[]; canEdit: boolean };

export function MapExplorer({ initial, pages, canEdit }: Props) {
  // Les pages non publiées ne sont pas renvoyées aux joueurs : on ne montre pas de lien vers elles.
  const lisible = (slug: string | null): slug is string => !!slug && pages.some((p) => p.slug === slug);
  const [maps, setMaps] = useState<MapRow[]>(initial);
  const root = useMemo(() => maps.find((m) => !m.parent_id) ?? null, [maps]);
  const [curId, setCurId] = useState<string | null>(root?.id ?? null);
  const cur = maps.find((m) => m.id === curId) ?? root;
  const children = useMemo(() => maps.filter((m) => m.parent_id === cur?.id).sort((a, b) => a.sort - b.sort), [maps, cur]);
  const [hover, setHover] = useState<string | null>(null);
  const [popPos, setPopPos] = useState<{ left: number; top: number } | null>(null);
  const [fs, setFs] = useState(false);
  const [view, setView] = useState({ k: 1, x: 0, y: 0 });
  const [edit, setEdit] = useState(false);
  const [sel, setSel] = useState<string | null>(null); // zone sélectionnée en mode édition
  const [draw, setDraw] = useState<null | { x1: number; y1: number; x2: number; y2: number; active: boolean }>(null);
  const [drawMode, setDrawMode] = useState<null | "new" | "redraw">(null);
  const [msg, setMsg] = useState("");
  const mapRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const brumeRef = useRef<SVGImageElement>(null);
  const [plume, setPlume] = useState(false);
  const drag = useRef<null | { x: number; y: number; vx: number; vy: number; moved: boolean }>(null);
  const supabase = createClient();

  const VH = cur ? VW / (cur.aspect || 16 / 9) : 900;

  const chain = useMemo(() => {
    const out: MapRow[] = [];
    let m = cur;
    while (m) {
      out.unshift(m);
      m = maps.find((x) => x.id === m!.parent_id) ?? null;
    }
    return out;
  }, [cur, maps]);

  // Coordonnées écran → coordonnées de la carte (0..1)
  const toMap = useCallback(
    (cx: number, cy: number) => {
      const r = svgRef.current!.getBoundingClientRect();
      const sc = Math.min(r.width / VW, r.height / VH),
        ox = (r.width - VW * sc) / 2,
        oy = (r.height - VH * sc) / 2;
      return { x: Math.min(1, Math.max(0, (cx - r.left - ox) / (VW * sc))), y: Math.min(1, Math.max(0, (cy - r.top - oy) / (VH * sc))) };
    },
    [VH],
  );

  const showPop = (m: MapRow) => {
    if (edit || !m.zone) return;
    setHover(m.id);
    const r = mapRef.current!.getBoundingClientRect(),
      s = svgRef.current!.getBoundingClientRect();
    const sc = Math.min(s.width / VW, s.height / VH),
      ox = s.left - r.left + (s.width - VW * sc) / 2,
      oy = s.top - r.top + (s.height - VH * sc) / 2;
    const z = m.zone,
      pw = popRef.current?.offsetWidth || 240,
      ph = popRef.current?.offsetHeight || 180;
    let x = ox + z.x2 * VW * sc + 10;
    const y0 = oy + z.y1 * VH * sc;
    if (x + pw > r.width - 8) x = ox + z.x1 * VW * sc - pw - 10;
    if (x < 8) x = Math.min(r.width - pw - 8, ox + z.x1 * VW * sc);
    const y = Math.min(Math.max(8, y0), r.height - ph - 8);
    setPopPos({ left: x, top: y });
  };

  const open = (m: MapRow) => {
    if (!m.image || !m.zone || !svgRef.current) return;
    setHover(null);
    const svg = svgRef.current,
      r = svg.getBoundingClientRect();
    const sc = Math.min(r.width / VW, r.height / VH),
      ox = (r.width - VW * sc) / 2,
      oy = (r.height - VH * sc) / 2;
    const z = m.zone;
    const bx = ox + z.x1 * VW * sc,
      by = oy + z.y1 * VH * sc,
      bw = (z.x2 - z.x1) * VW * sc,
      bh = (z.y2 - z.y1) * VH * sc;
    const k = Math.min(r.width / bw, r.height / bh) * 0.95,
      tx = r.width / 2 - (bx + bw / 2) * k,
      ty = r.height / 2 - (by + bh / 2) * k;
    svg.style.transformOrigin = "0 0";
    const a = svg.animate(
      [
        { transform: "none", filter: "none" },
        { transform: `translate(${tx}px,${ty}px) scale(${k})`, filter: "blur(1.5px)" },
      ],
      { duration: 750, easing: "cubic-bezier(.5,0,.3,1)", fill: "forwards" },
    );
    a.onfinish = () => {
      setView({ k: 1, x: 0, y: 0 });
      setCurId(m.id);
      requestAnimationFrame(() => {
        svg.getAnimations().forEach((x) => x.cancel());
        svg.animate([{ opacity: 0, transform: "scale(1.04)" }, { opacity: 1, transform: "none" }], { duration: 450, easing: "ease-out" });
      });
    };
  };

  const goTo = (id: string) => {
    if (id === curId) return;
    setHover(null);
    setSel(null);
    setView({ k: 1, x: 0, y: 0 });
    setCurId(id);
    requestAnimationFrame(() =>
      svgRef.current?.animate([{ opacity: 0, transform: "scale(1.06)" }, { opacity: 1, transform: "none" }], { duration: 450, easing: "ease-out" }),
    );
  };

  // Kidda : précharge l'image, puis un seul flash bref (pas de clignotement) à chaque arrivée sur sa carte.
  useEffect(() => {
    if (maps.some(isKidda)) new Image().src = BRUME;
  }, [maps]);
  const kidda = isKidda(cur) && !edit;
  useEffect(() => {
    const el = brumeRef.current;
    if (!kidda || !el) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const a = el.animate(
      calm
        ? [{ opacity: 0 }, { opacity: 1, offset: 0.4 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }]
        : [{ opacity: 0 }, { opacity: 1, offset: 0.1 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }],
      { duration: calm ? 900 : 160, delay: 350, easing: "linear" },
    );
    return () => a.cancel();
  }, [kidda, curId]);

  // Plein écran
  useEffect(() => {
    if (!fs) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setFs(false);
    document.addEventListener("keydown", esc);
    const M = mapRef.current;
    M?.requestFullscreen?.().catch(() => {});
    const onFs = () => !document.fullscreenElement && setFs(false);
    document.addEventListener("fullscreenchange", onFs);
    return () => {
      document.removeEventListener("keydown", esc);
      document.removeEventListener("fullscreenchange", onFs);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    };
  }, [fs]);

  // Zoom (+ / − / molette) et déplacement
  const zoomBy = (f: number, cx?: number, cy?: number) =>
    setView((v) => {
      const k = Math.min(6, Math.max(1, v.k * f));
      if (k === 1) return { k: 1, x: 0, y: 0 };
      const r = mapRef.current!.getBoundingClientRect();
      const px = cx === undefined ? r.width / 2 : cx - r.left,
        py = cy === undefined ? r.height / 2 : cy - r.top;
      const x = px - ((px - v.x) * k) / v.k,
        y = py - ((py - v.y) * k) / v.k;
      return clampView({ k, x, y }, r.width, r.height);
    });

  useEffect(() => {
    const M = mapRef.current;
    if (!M) return;
    const wheel = (e: WheelEvent) => {
      if (drawMode) return;
      e.preventDefault();
      zoomBy(e.deltaY < 0 ? 1.2 : 1 / 1.2, e.clientX, e.clientY);
    };
    M.addEventListener("wheel", wheel, { passive: false });
    return () => M.removeEventListener("wheel", wheel);
  });

  const onPointerDown = (e: React.PointerEvent) => {
    if ((e.target as Element).closest(".zoom,.detbar,.pop,.mapedit-bar")) return;
    if (drawMode) {
      const p = toMap(e.clientX, e.clientY);
      setDraw({ x1: p.x, y1: p.y, x2: p.x, y2: p.y, active: true });
      (e.currentTarget as Element).setPointerCapture(e.pointerId);
      return;
    }
    if (view.k > 1) drag.current = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y, moved: false };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (draw?.active) {
      const p = toMap(e.clientX, e.clientY);
      setDraw((d) => (d ? { ...d, x2: p.x, y2: p.y } : d));
      return;
    }
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x,
      dy = e.clientY - d.y;
    if (Math.abs(dx) + Math.abs(dy) > 4) d.moved = true;
    const r = mapRef.current!.getBoundingClientRect();
    setView((v) => clampView({ k: v.k, x: d.vx + dx, y: d.vy + dy }, r.width, r.height));
  };
  const onPointerUp = async () => {
    if (draw?.active) {
      const z = norm(draw);
      setDraw(null);
      if (z.x2 - z.x1 < 0.01 || z.y2 - z.y1 < 0.01) return;
      if (drawMode === "new") await addZone(z);
      else if (drawMode === "redraw" && sel) await updateMap(sel, { zone: z });
      setDrawMode(null);
      return;
    }
    setTimeout(() => (drag.current = null), 0);
  };

  // ---- Écritures (MJ) ----
  async function updateMap(id: string, patch: Partial<MapRow>) {
    setMaps((ms) => ms.map((m) => (m.id === id ? { ...m, ...patch } : m)));
    const { error } = await supabase.from("maps").update(patch).eq("id", id);
    setMsg(error ? "Erreur : " + error.message : "Enregistré.");
  }
  async function addZone(zone: Zone) {
    if (!cur) return;
    const row = { parent_id: cur.id, name: "Nouvelle zone", zone, color: "#95B1C6", sort: children.length + 1, aspect: 16 / 9 };
    const { data, error } = await supabase.from("maps").insert(row).select().single();
    if (error) return setMsg("Erreur : " + error.message);
    setMaps((ms) => [...ms, data as MapRow]);
    setSel((data as MapRow).id);
    setMsg("Zone ajoutée : donnez-lui un nom et une carte détaillée.");
  }
  async function removeMap(id: string) {
    const m = maps.find((x) => x.id === id);
    if (!m || !confirm(`Supprimer « ${m.name} » et toutes ses sous-cartes ?`)) return;
    const { error } = await supabase.from("maps").delete().eq("id", id);
    if (error) return setMsg("Erreur : " + error.message);
    const gone = new Set([id]);
    let grew = true;
    while (grew) {
      grew = false;
      maps.forEach((x) => {
        if (x.parent_id && gone.has(x.parent_id) && !gone.has(x.id)) {
          gone.add(x.id);
          grew = true;
        }
      });
    }
    setMaps((ms) => ms.filter((x) => !gone.has(x.id)));
    setSel(null);
  }
  async function changeImage(id: string) {
    const f = await pickFile();
    if (!f) return;
    setMsg("Envoi de l'image…");
    try {
      const { path, aspect } = await uploadImage(f, "public/cartes", 3200);
      await updateMap(id, { image: path, aspect });
    } catch (e) {
      setMsg((e as Error).message);
    }
  }
  async function createRoot() {
    const { data, error } = await supabase.from("maps").insert({ name: "Le monde", aspect: 16 / 9 }).select().single();
    if (error) return setMsg("Erreur : " + error.message);
    setMaps([data as MapRow]);
    setCurId((data as MapRow).id);
    setEdit(true);
  }

  if (!cur)
    return (
      <div className="card pad empty-state">
        Aucune carte pour l&apos;instant.
        {canEdit && (
          <div style={{ marginTop: 12 }}>
            <button className="btn p" onClick={createRoot}>
              Créer la carte du monde
            </button>
          </div>
        )}
      </div>
    );

  const editing = maps.find((m) => m.id === (sel ?? cur.id))!;
  const hov = children.find((c) => c.id === hover);
  const parent = chain.length > 1 ? chain[chain.length - 2] : null;
  const dz = draw ? norm(draw) : null;

  return (
    <>
      <div className="ph">
        <div>
          <h2>{chain.length > 1 ? `Carte de ${cur.name}` : cur.name}</h2>
          <p>{chain.length > 1 ? (cur.motto ? `« ${cur.motto} »` : cur.description) : cur.description || "Survolez une zone pour la découvrir, cliquez pour ouvrir sa carte."}</p>
        </div>
        {canEdit && (
          <button className={"btn" + (edit ? " p" : "")} onClick={() => (setEdit(!edit), setSel(null), setDrawMode(null), setMsg(""))}>
            <Icon id="i-edit" />
            {edit ? "Terminer" : "Modifier la carte"}
          </button>
        )}
      </div>

      {chain.length > 1 && (
        <div className="crumb map-crumb">
          {chain.map((m, i) => (
            <span key={m.id}>
              {i > 0 && " / "}
              {i < chain.length - 1 ? (
                <a href="#" onClick={(e) => (e.preventDefault(), goTo(m.id))}>
                  {m.name}
                </a>
              ) : (
                <b>{m.name}</b>
              )}
            </span>
          ))}
        </div>
      )}

      <div
        ref={mapRef}
        className={"map" + (fs ? " fs" : "") + (edit ? " editing" : "") + (drawMode ? " drawing" : "")}
        style={{ aspectRatio: String(cur.aspect || 16 / 9) }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onMouseLeave={() => setHover(null)}
      >
        <div className="mapview" style={{ transform: `translate(${view.x}px,${view.y}px) scale(${view.k})` }}>
          <svg id="mapsvg" ref={svgRef} viewBox={`0 0 ${VW} ${VH}`} preserveAspectRatio="xMidYMid meet" aria-label={`Carte : ${cur.name}`}>
            {cur.image ? (
              <image href={mediaUrl(cur.image)} x="0" y="0" width={VW} height={VH} preserveAspectRatio="none" />
            ) : (
              <text x={VW / 2} y={VH / 2} textAnchor="middle" className="map-noimg">
                {canEdit ? "Pas encore d'image : « Modifier la carte » puis « Changer l'image »" : "Carte à venir"}
              </text>
            )}
            {kidda && <image ref={brumeRef} href={BRUME} x="0" y="0" width={VW} height={VH} preserveAspectRatio="none" opacity="0" pointerEvents="none" aria-hidden="true" />}
            {children
              .filter((c) => c.zone)
              .map((c) => {
                const z = c.zone!;
                return (
                  <rect
                    key={c.id}
                    className={"nat" + (hover === c.id || sel === c.id ? " on" : "")}
                    tabIndex={0}
                    role="button"
                    aria-label={c.name}
                    x={z.x1 * VW}
                    y={z.y1 * VH}
                    width={(z.x2 - z.x1) * VW}
                    height={(z.y2 - z.y1) * VH}
                    rx="22"
                    style={{ ["--nc" as string]: c.color }}
                    onMouseEnter={() => showPop(c)}
                    onFocus={() => showPop(c)}
                    onClick={() => {
                      if (drag.current?.moved) return;
                      if (edit) setSel(c.id);
                      else open(c);
                    }}
                    onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), edit ? setSel(c.id) : open(c))}
                  />
                );
              })}
            {/* Jeu de piste : une petite plume à l’encre, dans la boussole (côté est du monde), ouvre une carte cachée. */}
            {cur.id === root?.id && !edit && (
              <g
                className="map-plume"
                transform={`translate(${VW * 0.879} ${VH * 0.884}) rotate(-135) scale(0.36)`}
                role="button"
                tabIndex={0}
                aria-label="Une plume rouge"
                onClick={() => !drag.current?.moved && setPlume(true)}
                onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), setPlume(true))}
              >
                <rect x="-14" y="-26" width="28" height="56" fill="transparent" stroke="none" />
                <path d="M0 26 L0 -22 M0 -22 C9 -14 10 2 0 14 C-9 2 -8 -14 0 -22 M0 -10 L6 -15 M0 -3 L7 -8 M0 4 L6 0 M0 -10 L-6 -15 M0 -3 L-7 -8 M0 4 L-6 0" />
              </g>
            )}
            {dz && <rect className="nat on drawrect" x={dz.x1 * VW} y={dz.y1 * VH} width={(dz.x2 - dz.x1) * VW} height={(dz.y2 - dz.y1) * VH} rx="22" />}
          </svg>
        </div>

        {plume && <CarteCachee n={4} onClose={() => setPlume(false)} />}
        <div className="zoom">
          <button className="btn" id="mapfs" type="button" aria-label={fs ? "Quitter le plein écran" : "Plein écran"} title={fs ? "Quitter le plein écran" : "Plein écran"} onClick={() => setFs(!fs)}>
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path className="fs-on" d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
              <path className="fs-off" d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />
            </svg>
          </button>
          <button className="btn" type="button" aria-label="Zoom avant" onClick={() => zoomBy(1.4)}>
            +
          </button>
          <button className="btn" type="button" aria-label="Zoom arrière" onClick={() => zoomBy(1 / 1.4)}>
            −
          </button>
        </div>

        {parent && (
          <div className="detbar">
            <button className="btn sm" type="button" onClick={() => goTo(parent.id)}>
              ← {parent.parent_id ? parent.name : "Le monde"}
            </button>
            <span className="badge" style={{ color: cur.color }}>
              {cur.name}
            </span>
          </div>
        )}

        {edit && (
          <div className="mapedit-bar">
            {drawMode ? (
              <>
                <span>Tracez la zone en glissant sur la carte.</span>
                <button className="btn sm" onClick={() => setDrawMode(null)}>
                  Annuler
                </button>
              </>
            ) : (
              <button className="btn sm p" onClick={() => (setDrawMode("new"), setView({ k: 1, x: 0, y: 0 }))}>
                <Icon id="i-plus" />
                Ajouter une zone
              </button>
            )}
          </div>
        )}

        <div ref={popRef} className={"card pop" + (hov && popPos ? " show" : "")} style={popPos ?? undefined}>
          {hov && (
            <>
              <span className="badge" style={{ color: hov.color }}>
                {chain.length === 1 ? "Nation" : "Lieu"}
              </span>
              <h3 style={{ marginTop: 8 }}>{hov.name}</h3>
              {hov.motto && <p style={{ fontStyle: "italic" }}>« {hov.motto} »</p>}
              {hov.description && (
                <p className="small muted" style={{ marginTop: 6 }}>
                  {hov.description}
                </p>
              )}
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {hov.image && (
                  <button className="btn sm p" onClick={() => open(hov)}>
                    Voir la carte
                  </button>
                )}
                {lisible(hov.page_slug) && (
                  <Link className="btn sm" href={`/encyclopedie/pages/${hov.page_slug}`}>
                    Lire la fiche
                  </Link>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {edit && editing && (
        <div className="card pad mapedit">
          <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
            <h3>{sel ? `Zone : ${editing.name}` : `Cette carte : ${editing.name}`}</h3>
            {sel && (
              <button className="btn sm g" onClick={() => setSel(null)}>
                ← Revenir à la carte entière
              </button>
            )}
          </div>
          <div className="g2">
            <label className="field">
              Nom
              <input key={editing.id + "n"} defaultValue={editing.name} onBlur={(e) => e.target.value !== editing.name && updateMap(editing.id, { name: e.target.value })} />
            </label>
            <label className="field">
              Couleur de la zone
              <input type="color" key={editing.id + "c"} defaultValue={editing.color} onChange={(e) => updateMap(editing.id, { color: e.target.value })} />
            </label>
          </div>
          <label className="field">
            Devise
            <input key={editing.id + "m"} defaultValue={editing.motto} onBlur={(e) => e.target.value !== editing.motto && updateMap(editing.id, { motto: e.target.value })} />
          </label>
          <label className="field">
            Courte description
            <textarea key={editing.id + "d"} defaultValue={editing.description} onBlur={(e) => e.target.value !== editing.description && updateMap(editing.id, { description: e.target.value })} />
          </label>
          <label className="field">
            Page de l&apos;encyclopédie liée
            <select className="in" key={editing.id + "p"} defaultValue={editing.page_slug ?? ""} onChange={(e) => updateMap(editing.id, { page_slug: e.target.value || null })}>
              <option value="">Aucune</option>
              {pages.map((p) => (
                <option key={p.slug} value={p.slug}>
                  {p.title}
                </option>
              ))}
            </select>
          </label>
          <div className="acts">
            <button className="btn" onClick={() => changeImage(editing.id)}>
              <Icon id="i-img" />
              {editing.image ? "Changer l'image" : "Ajouter l'image de la carte"}
            </button>
            {sel && (
              <>
                <button className="btn" onClick={() => (setDrawMode("redraw"), setView({ k: 1, x: 0, y: 0 }))}>
                  Redessiner la zone
                </button>
                {editing.image && (
                  <button className="btn" onClick={() => (setEdit(false), open(editing))}>
                    Ouvrir sa carte
                  </button>
                )}
                <button className="btn g" style={{ color: "#8a1f1f" }} onClick={() => removeMap(editing.id)}>
                  Supprimer la zone
                </button>
              </>
            )}
          </div>
          <p className="small muted" style={{ margin: 0 }}>
            {msg ||
              "Pour ajouter un niveau de zoom (région, ville…), ouvrez la carte concernée, cliquez sur « Ajouter une zone », tracez-la, puis ajoutez son image."}
          </p>
        </div>
      )}

      {children.length > 0 && (
        <div className="g3" id="regions">
          {children.map((n) => (
            <div
              key={n.id}
              className="card pad nation"
              tabIndex={0}
              style={{ ["--nc" as string]: n.color }}
              onClick={() => (edit ? setSel(n.id) : n.image ? open(n) : lisible(n.page_slug) && (location.href = `/encyclopedie/pages/${n.page_slug}`))}
            >
              <h3>{n.name}</h3>
              {n.motto && <p style={{ fontStyle: "italic", margin: "6px 0 0" }}>« {n.motto} »</p>}
              {n.description && (
                <p className="small muted" style={{ margin: "6px 0 0" }}>
                  {n.description}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </>
  );
}

function norm(d: { x1: number; y1: number; x2: number; y2: number }): Zone {
  return { x1: Math.min(d.x1, d.x2), y1: Math.min(d.y1, d.y2), x2: Math.max(d.x1, d.x2), y2: Math.max(d.y1, d.y2) };
}
function clampView(v: { k: number; x: number; y: number }, w: number, h: number) {
  return { k: v.k, x: Math.min(0, Math.max(w - w * v.k, v.x)), y: Math.min(0, Math.max(h - h * v.k, v.y)) };
}
