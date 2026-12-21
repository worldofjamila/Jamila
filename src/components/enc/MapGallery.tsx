"use client";
/* Galerie des cartes pour les modes « En jeu » : toutes les cartes en vignettes, une carte ouverte en grand avec zoom. */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { mediaUrl } from "@/lib/media";
import { createClient } from "@/lib/supabase/client";
import type { MapRow } from "@/lib/types";

const MIN = 1,
  MAX = 10;

/** Cartes dans l'ordre de l'encyclopédie (monde, puis ses régions, puis leurs villes…), avec leur chemin. */
function ordered(maps: MapRow[]) {
  const kids = new Map<string | null, MapRow[]>();
  maps.forEach((m) => kids.set(m.parent_id, [...(kids.get(m.parent_id) ?? []), m]));
  kids.forEach((v) => v.sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name, "fr")));
  const out: { m: MapRow; path: string[] }[] = [];
  const seen = new Set<string>();
  const walk = (p: string | null, path: string[]) =>
    (kids.get(p) ?? []).forEach((m) => {
      if (seen.has(m.id)) return;
      seen.add(m.id);
      out.push({ m, path });
      walk(m.id, [...path, m.name]);
    });
  walk(null, []);
  maps.forEach((m) => !seen.has(m.id) && out.push({ m, path: [] })); // parent introuvable
  return out.filter((x) => x.m.image);
}

export function MapGallery() {
  const [maps, setMaps] = useState<MapRow[] | null>(null);
  const [err, setErr] = useState("");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    createClient()
      .from("maps")
      .select("*")
      .order("sort")
      .then(({ data, error }) => {
        if (error) setErr("Cartes introuvables : " + error.message);
        setMaps((data ?? []) as MapRow[]);
      });
  }, []);

  const list = useMemo(() => ordered(maps ?? []), [maps]);
  const words = q
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  const shown = words.length
    ? list.filter(({ m, path }) => {
        const hay = [m.name, m.motto, ...path]
          .join(" ")
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .toLowerCase();
        return words.every((w) => hay.includes(w));
      })
    : list;
  const idx = open ? list.findIndex((x) => x.m.id === open) : -1;

  return (
    <section className="mg" aria-label="Cartes">
      <header className="mg-h">
        <h3>Cartes</h3>
        <span>{maps ? `${list.length} carte${list.length > 1 ? "s" : ""}` : "Chargement…"}</span>
        {list.length > 6 && <input className="mg-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher une carte…" aria-label="Chercher une carte" />}
      </header>
      {err && <p className="mg-err">{err}</p>}
      <ul className="mg-grid">
        {shown.map(({ m, path }) => (
          <li key={m.id}>
            <button type="button" className="mg-card" onClick={() => setOpen(m.id)} style={{ ["--c" as string]: m.color || "#95B1C6" }}>
              <span className="mg-img">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={mediaUrl(m.image)} alt="" loading="lazy" />
              </span>
              <span className="mg-lbl">
                <b>{m.name}</b>
                <small>{path.length ? path.join(" › ") : "Carte du monde"}</small>
              </span>
            </button>
          </li>
        ))}
        {maps && !list.length && <li className="mg-empty">Aucune carte n&apos;a encore d&apos;image. Ajoutez-les depuis l&apos;encyclopédie, page Carte.</li>}
        {list.length > 0 && !shown.length && <li className="mg-empty">Aucune carte ne correspond.</li>}
      </ul>
      {idx >= 0 && (
        <MapViewer
          key={list[idx].m.id}
          m={list[idx].m}
          path={list[idx].path}
          onClose={() => setOpen(null)}
          onPrev={idx > 0 ? () => setOpen(list[idx - 1].m.id) : undefined}
          onNext={idx < list.length - 1 ? () => setOpen(list[idx + 1].m.id) : undefined}
        />
      )}
    </section>
  );
}

type View = { k: number; x: number; y: number };

/** Une carte en grand : molette, boutons + / −, double-clic et pincement pour zoomer ; glisser pour se déplacer. */
function MapViewer({ m, path, onClose, onPrev, onNext }: { m: MapRow; path: string[]; onClose: () => void; onPrev?: () => void; onNext?: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [v, setV] = useState<View>({ k: 1, x: 0, y: 0 });
  const pts = useRef(new Map<number, { x: number; y: number }>());
  const last = useRef<{ x: number; y: number; d: number } | null>(null);

  // Garde l'image dans le cadre (pas de vide autour quand on est zoomé)
  const clamp = useCallback((n: View): View => {
    const el = box.current;
    const k = Math.max(MIN, Math.min(MAX, n.k));
    if (!el) return { ...n, k };
    const w = el.clientWidth,
      h = el.clientHeight;
    const mx = (w * (k - 1)) / 2,
      my = (h * (k - 1)) / 2;
    return { k, x: Math.max(-mx, Math.min(mx, n.x)), y: Math.max(-my, Math.min(my, n.y)) };
  }, []);
  // Zoom autour d'un point de l'écran (coordonnées client)
  const zoomAt = useCallback(
    (f: number, cx?: number, cy?: number) =>
      setV((p) => {
        const el = box.current;
        if (!el) return p;
        const r = el.getBoundingClientRect();
        const px = (cx ?? r.left + r.width / 2) - (r.left + r.width / 2),
          py = (cy ?? r.top + r.height / 2) - (r.top + r.height / 2);
        const k = Math.max(MIN, Math.min(MAX, p.k * f)),
          g = k / p.k;
        return clamp({ k, x: px - (px - p.x) * g, y: py - (py - p.y) * g });
      }),
    [clamp],
  );

  useEffect(() => {
    const el = box.current!;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomAt(Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0018)), e.clientX, e.clientY);
    };
    el.addEventListener("wheel", wheel, { passive: false });
    const key = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.key === "Escape") {
        e.stopImmediatePropagation();
        onClose();
      } else if (e.key === "+" || e.key === "=") zoomAt(1.4);
      else if (e.key === "-") zoomAt(1 / 1.4);
      else if (e.key === "0") setV({ k: 1, x: 0, y: 0 });
      else if (e.key === "ArrowLeft" && onPrev) onPrev();
      else if (e.key === "ArrowRight" && onNext) onNext();
    };
    document.addEventListener("keydown", key, true);
    const fit = () => setV((p) => clamp(p));
    window.addEventListener("resize", fit);
    return () => {
      el.removeEventListener("wheel", wheel);
      document.removeEventListener("keydown", key, true);
      window.removeEventListener("resize", fit);
    };
  }, [zoomAt, clamp, onClose, onPrev, onNext]);

  const info = () => {
    const p = [...pts.current.values()];
    if (!p.length) return null;
    const x = p.reduce((s, a) => s + a.x, 0) / p.length,
      y = p.reduce((s, a) => s + a.y, 0) / p.length;
    const d = p.length > 1 ? Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) : 0;
    return { x, y, d };
  };
  const down = (e: React.PointerEvent) => {
    if ((e.target as Element).closest("button")) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    last.current = info();
  };
  const move = (e: React.PointerEvent) => {
    if (!pts.current.has(e.pointerId)) return;
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const now = info(),
      before = last.current;
    if (!now || !before) return;
    if (now.d && before.d) zoomAt(now.d / before.d, now.x, now.y);
    setV((p) => clamp({ ...p, x: p.x + now.x - before.x, y: p.y + now.y - before.y }));
    last.current = now;
  };
  const up = (e: React.PointerEvent) => {
    pts.current.delete(e.pointerId);
    last.current = info();
  };

  return (
    <div className="mg-view" role="dialog" aria-modal="true" aria-label={`Carte : ${m.name}`}>
      <header className="mg-vh">
        <div>
          <small>{path.length ? path.join(" › ") : "Carte du monde"}</small>
          <h3>{m.name}</h3>
          {m.motto && <p>« {m.motto} »</p>}
        </div>
        <div className="mg-acts">
          <button type="button" className="btn" onClick={onPrev} disabled={!onPrev} aria-label="Carte précédente">
            ‹
          </button>
          <button type="button" className="btn" onClick={onNext} disabled={!onNext} aria-label="Carte suivante">
            ›
          </button>
          <button type="button" className="btn" onClick={onClose} autoFocus>
            <Icon id="i-x" />
            <span>Toutes les cartes</span>
          </button>
        </div>
      </header>
      <div
        className={"mg-stage" + (v.k > 1 ? " zoomed" : "")}
        ref={box}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onDoubleClick={(e) => (v.k >= MAX * 0.9 ? setV({ k: 1, x: 0, y: 0 }) : zoomAt(2, e.clientX, e.clientY))}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={mediaUrl(m.image)} alt={`Carte : ${m.name}`} draggable={false} style={{ transform: `translate(${v.x}px,${v.y}px) scale(${v.k})` }} />
        <div className="mg-zoom">
          <button type="button" className="btn" onClick={() => zoomAt(1.4)} disabled={v.k >= MAX} aria-label="Zoom avant">
            +
          </button>
          <span>{Math.round(v.k * 100)} %</span>
          <button type="button" className="btn" onClick={() => zoomAt(1 / 1.4)} disabled={v.k <= MIN} aria-label="Zoom arrière">
            −
          </button>
          <button type="button" className="btn" onClick={() => setV({ k: 1, x: 0, y: 0 })} disabled={v.k === 1} aria-label="Carte entière">
            <Icon id="i-expand" />
          </button>
        </div>
      </div>
      <p className="mg-tip">Molette, pincement ou double-clic pour zoomer · glisser pour se déplacer · flèches pour changer de carte</p>
    </div>
  );
}
