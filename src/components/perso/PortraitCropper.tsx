"use client";
/* Recadrage du portrait : on déplace l'image dans un cadre 4:5 et on zoome.
   Le résultat est enregistré déjà recadré, pour être identique sur la fiche, la liste et le PDF. */
import { useEffect, useRef, useState } from "react";
import { Modal } from "@/components/Modal";

/** Proportions du portrait (largeur / hauteur), les mêmes partout sur le site. */
export const PORTRAIT_RATIO = 4 / 5;
const FW = 280;
const FH = FW / PORTRAIT_RATIO;
const OUT_W = 720;

type Props = { src: string; onCancel: () => void; onDone: (blob: Blob) => Promise<void> | void };

export function PortraitCropper({ src, onCancel, onDone }: Props) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const drag = useRef<{ px: number; py: number; x: number; y: number } | null>(null);

  useEffect(() => {
    const i = new Image();
    i.onload = () => {
      const s = Math.max(FW / i.naturalWidth, FH / i.naturalHeight);
      setPos({ x: (FW - i.naturalWidth * s) / 2, y: (FH - i.naturalHeight * s) / 2 });
      setImg(i);
    };
    i.onerror = () => setErr("Impossible d'ouvrir cette image.");
    i.src = src;
  }, [src]);

  const base = img ? Math.max(FW / img.naturalWidth, FH / img.naturalHeight) : 1;
  const s = base * zoom;
  const w = img ? img.naturalWidth * s : FW;
  const h = img ? img.naturalHeight * s : FH;
  const clamp = (p: { x: number; y: number }, ww = w, hh = h) => ({
    x: Math.min(0, Math.max(FW - ww, p.x)),
    y: Math.min(0, Math.max(FH - hh, p.y)),
  });

  function setZoomAround(z: number) {
    if (!img) return;
    z = Math.max(1, Math.min(4, z));
    const ns = base * z;
    // Zoom centré sur le milieu du cadre
    const cx = (FW / 2 - pos.x) / s,
      cy = (FH / 2 - pos.y) / s;
    setPos(clamp({ x: FW / 2 - cx * ns, y: FH / 2 - cy * ns }, img.naturalWidth * ns, img.naturalHeight * ns));
    setZoom(z);
  }

  async function confirm() {
    if (!img) return;
    setBusy(true);
    const r = OUT_W / FW;
    const c = document.createElement("canvas");
    c.width = OUT_W;
    c.height = Math.round(FH * r);
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, pos.x * r, pos.y * r, w * r, h * r);
    const blob = await new Promise<Blob | null>((res) => c.toBlob(res, "image/jpeg", 0.9));
    if (!blob) {
      setBusy(false);
      return setErr("Le recadrage a échoué.");
    }
    try {
      await onDone(blob);
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <Modal title="Recadrer le portrait" onClose={onCancel}>
      <div style={{ display: "grid", gap: 12, justifyItems: "center" }}>
        <p className="small muted" style={{ margin: 0 }}>
          Faites glisser l&apos;image pour la placer, et zoomez avec la glissière ou la molette.
        </p>
        <div
          className="crop-frame"
          style={{ width: FW, height: FH }}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = { px: e.clientX, py: e.clientY, x: pos.x, y: pos.y };
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (d) setPos(clamp({ x: d.x + e.clientX - d.px, y: d.y + e.clientY - d.py }));
          }}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
          onWheel={(e) => setZoomAround(zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08))}
        >
          {img && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={src} alt="" draggable={false} style={{ position: "absolute", left: pos.x, top: pos.y, width: w, height: h, maxWidth: "none" }} />
          )}
        </div>
        <label className="field" style={{ width: FW }}>
          Zoom
          <input type="range" min={1} max={4} step={0.01} value={zoom} onChange={(e) => setZoomAround(+e.target.value)} />
        </label>
        {err && <p className="err">{err}</p>}
        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", width: "100%" }}>
          <button type="button" className="btn g" onClick={onCancel}>
            Annuler
          </button>
          <button type="button" className="btn p" disabled={!img || busy} onClick={confirm}>
            {busy ? "Enregistrement…" : "Valider"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
