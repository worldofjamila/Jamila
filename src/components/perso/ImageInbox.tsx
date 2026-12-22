"use client";
/* Mode « En jeu » d'un personnage : les images envoyées par le maître du jeu s'ouvrent en fenêtre. */
import { useEffect, useRef, useState } from "react";
import { ZoomStage } from "@/components/ZoomViewer";
import { mediaUrl } from "@/lib/media";
import { createClient } from "@/lib/supabase/client";
import type { ImageSend } from "@/lib/types";

const EVERY = 5000;

export function ImageInbox({ characterId }: { characterId: string }) {
  const [queue, setQueue] = useState<ImageSend[]>([]);
  const seen = useRef(new Set<string>()); // fermées ici, même si l'enregistrement n'est pas encore arrivé
  const cur = queue[0];

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let off = false;
    const check = async () => {
      if (!document.hidden) {
        const { data, error } = await createClient().from("image_sends").select("*").eq("character_id", characterId).is("seen_at", null).order("created_at");
        if (off) return;
        // Table absente : le script SQL « galerie d'histoire » n'a pas été lancé, inutile d'insister.
        if (error?.code === "PGRST205" || error?.code === "42P01") return;
        if (data) setQueue((data as ImageSend[]).filter((x) => !seen.current.has(x.id)));
      }
      timer = setTimeout(check, EVERY);
    };
    check();
    return () => {
      off = true;
      clearTimeout(timer);
    };
  }, [characterId]);

  if (!cur) return null;
  const close = () => {
    seen.current.add(cur.id);
    setQueue((q) => q.filter((x) => x.id !== cur.id));
    createClient()
      .rpc("image_seen", { p_send: cur.id })
      .then(({ error }) => error && console.error("Image vue non enregistrée :", error.message));
  };
  return <Popup key={cur.id} send={cur} more={queue.length - 1} onClose={close} />;
}

function Popup({ send, more, onClose }: { send: ImageSend; more: number; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    // Le cadre prend le focus, pas le bouton : une touche tapée au même moment ne ferme pas l'image.
    ref.current?.focus();
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopImmediatePropagation();
      close.current();
    };
    document.addEventListener("keydown", esc, true);
    return () => document.removeEventListener("keydown", esc, true);
  }, []);
  return (
    <div className="inbox">
      <div className="inbox-card" ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Image du maître du jeu">
        <h3>Le maître du jeu vous montre une image</h3>
        <ZoomStage src={mediaUrl(send.path)} alt={send.comment || "Image envoyée par le maître du jeu"} />
        {send.comment && <p className="inbox-txt">{send.comment}</p>}
        <footer>
          <small>Elle est rangée dans la galerie de vos notes.</small>
          <button type="button" className="btn p" onClick={onClose}>
            {more > 0 ? `Image suivante (${more})` : "Fermer"}
          </button>
        </footer>
      </div>
    </div>
  );
}
