"use client";
/* Image en grand avec zoom : cartes, galerie d'une histoire, image reçue en mode « En jeu ». */
import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";

const MIN = 1,
  MAX = 10;

const typing = (t: EventTarget | null) => t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement;

type View = { k: number; x: number; y: number };

/** L'image elle-même : molette, boutons + / −, double-clic et pincement pour zoomer ; glisser pour se déplacer. */
export function ZoomStage({ src, alt }: { src: string; alt: string }) {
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
      if (typing(e.target)) return;
      if (e.key === "+" || e.key === "=") zoomAt(1.4);
      else if (e.key === "-") zoomAt(1 / 1.4);
      else if (e.key === "0") setV({ k: 1, x: 0, y: 0 });
    };
    document.addEventListener("keydown", key, true);
    const fit = () => setV((p) => clamp(p));
    window.addEventListener("resize", fit);
    return () => {
      el.removeEventListener("wheel", wheel);
      document.removeEventListener("keydown", key, true);
      window.removeEventListener("resize", fit);
    };
  }, [zoomAt, clamp]);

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
      <img src={src} alt={alt} draggable={false} style={{ transform: `translate(${v.x}px,${v.y}px) scale(${v.k})` }} />
      <div className="mg-zoom">
        <button type="button" className="btn" onClick={() => zoomAt(1.4)} disabled={v.k >= MAX} aria-label="Zoom avant">
          +
        </button>
        <span>{Math.round(v.k * 100)} %</span>
        <button type="button" className="btn" onClick={() => zoomAt(1 / 1.4)} disabled={v.k <= MIN} aria-label="Zoom arrière">
          −
        </button>
        <button type="button" className="btn" onClick={() => setV({ k: 1, x: 0, y: 0 })} disabled={v.k === 1} aria-label="Image entière">
          <Icon id="i-expand" />
        </button>
      </div>
    </div>
  );
}

type Props = {
  label: string;
  eyebrow: string;
  title: string;
  sub?: string;
  src: string;
  closeLabel: string;
  onClose: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  /** Panneau à droite de l'image (sous l'image sur téléphone). */
  children?: React.ReactNode;
};

/** Fenêtre plein cadre autour d'une image, avec précédente / suivante. */
export function ZoomViewer({ label, eyebrow, title, sub, src, closeLabel, onClose, onPrev, onNext, children }: Props) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (typing(e.target)) return;
      if (e.key === "Escape") {
        e.stopImmediatePropagation();
        onClose();
      } else if (e.key === "ArrowLeft" && onPrev) onPrev();
      else if (e.key === "ArrowRight" && onNext) onNext();
    };
    document.addEventListener("keydown", key, true);
    return () => document.removeEventListener("keydown", key, true);
  }, [onClose, onPrev, onNext]);

  return (
    <div className={"mg-view" + (children ? " with-panel" : "")} role="dialog" aria-modal="true" aria-label={label}>
      <header className="mg-vh">
        <div>
          <small>{eyebrow}</small>
          <h3>{title}</h3>
          {sub && <p>{sub}</p>}
        </div>
        <div className="mg-acts">
          <button type="button" className="btn" onClick={onPrev} disabled={!onPrev} aria-label="Image précédente">
            ‹
          </button>
          <button type="button" className="btn" onClick={onNext} disabled={!onNext} aria-label="Image suivante">
            ›
          </button>
          <button type="button" className="btn" onClick={onClose} aria-label={closeLabel} autoFocus>
            <Icon id="i-x" />
            <span>{closeLabel}</span>
          </button>
        </div>
      </header>
      <ZoomStage src={src} alt={label} />
      {children}
      <p className="mg-tip">Molette, pincement ou double-clic pour zoomer · glisser pour se déplacer · flèches pour changer d&apos;image</p>
    </div>
  );
}
