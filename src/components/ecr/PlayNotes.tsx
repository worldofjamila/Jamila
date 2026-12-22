"use client";
/* Mode « En jeu » d'un scénario : les notes illustrées de l'histoire, en lecture. */
import { useCallback, useEffect, useState } from "react";
import { RichText } from "@/components/RichText";
import { ZoomViewer } from "@/components/ZoomViewer";
import { RefProvider } from "@/components/ecr/Repertoire";
import type { Lists } from "@/lib/repertoire";
import { createClient } from "@/lib/supabase/client";
import type { PlayerChar, ScriptNode, StoryPage } from "@/lib/types";

type Props = {
  storyId: string;
  nodes: ScriptNode[];
  /** Scène en cours : sa page de notes s'ouvre d'abord, sauf si une page a déjà été choisie. */
  current: string | null;
  lists: Lists;
  players: PlayerChar[];
  open: string | null;
  onOpen: (id: string) => void;
};

export function PlayNotes({ storyId, nodes, current, lists, players, open, onOpen }: Props) {
  const [pages, setPages] = useState<StoryPage[] | null>(null);
  const [err, setErr] = useState("");
  const [zoom, setZoom] = useState<{ src: string; alt: string } | null>(null);
  const closeZoom = useCallback(() => setZoom(null), []);

  useEffect(() => {
    createClient()
      .from("story_pages")
      .select("*")
      .eq("story_id", storyId)
      .order("sort")
      .then(({ data, error }) => {
        if (error) setErr("Notes injoignables : " + error.message);
        setPages((data ?? []) as StoryPage[]);
      });
  }, [storyId]);

  const list = pages ?? [];
  const page = list.find((p) => p.id === open) ?? list.find((p) => current && p.node_id === current) ?? list[0];
  const scene = (p: StoryPage) => nodes.find((n) => n.id === p.node_id)?.title;

  return (
    <section className="mg pn" aria-label="Notes illustrées">
      <header className="mg-h">
        <h3>Notes illustrées</h3>
        <span>{pages ? `${list.length} page${list.length > 1 ? "s" : ""}` : "Chargement…"}</span>
      </header>
      {err && <p className="mg-err">{err}</p>}
      {pages && !err && !page && <p className="mg-empty">Aucune page. Ajoutez-les dans l&apos;écriture de l&apos;histoire, onglet Notes illustrées.</p>}
      {page && (
        <div className="pn-body">
          <nav className="pn-list" aria-label="Pages de notes">
            {list.map((p) => (
              <button key={p.id} type="button" aria-current={p.id === page.id ? "page" : undefined} onClick={() => onOpen(p.id)}>
                <b>{p.title}</b>
                {p.subtitle && <small>{p.subtitle}</small>}
                {scene(p) && <small className="pn-scene">{p.node_id === current ? "Scène en cours" : `Scène : ${scene(p)}`}</small>}
              </button>
            ))}
          </nav>
          <article
            key={page.id}
            className="pn-page"
            onClick={(e) => {
              if (e.target instanceof HTMLImageElement) setZoom({ src: e.target.src, alt: e.target.alt });
            }}
          >
            <h4>{page.title}</h4>
            {page.subtitle && <p className="pn-sub">{page.subtitle}</p>}
            {page.content ? (
              <RefProvider lists={lists} players={players}>
                <RichText value={page.content} />
              </RefProvider>
            ) : (
              <p className="mg-empty">Cette page est vide.</p>
            )}
          </article>
        </div>
      )}
      {zoom && page && <ZoomViewer label={zoom.alt || page.title} eyebrow="Notes illustrées" title={page.title} src={zoom.src} closeLabel="Retour aux notes" onClose={closeZoom} />}
    </section>
  );
}
