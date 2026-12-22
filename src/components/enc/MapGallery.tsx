"use client";
/* Galerie des cartes pour les modes « En jeu » : toutes les cartes en vignettes, une carte ouverte en grand avec zoom. */
import { useEffect, useMemo, useState } from "react";
import { ZoomViewer } from "@/components/ZoomViewer";
import { mediaUrl } from "@/lib/media";
import { createClient } from "@/lib/supabase/client";
import type { MapRow } from "@/lib/types";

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
        <ZoomViewer
          key={list[idx].m.id}
          label={`Carte : ${list[idx].m.name}`}
          eyebrow={list[idx].path.length ? list[idx].path.join(" › ") : "Carte du monde"}
          title={list[idx].m.name}
          sub={list[idx].m.motto && `« ${list[idx].m.motto} »`}
          src={mediaUrl(list[idx].m.image)}
          closeLabel="Toutes les cartes"
          onClose={() => setOpen(null)}
          onPrev={idx > 0 ? () => setOpen(list[idx - 1].m.id) : undefined}
          onNext={idx < list.length - 1 ? () => setOpen(list[idx + 1].m.id) : undefined}
        />
      )}
    </section>
  );
}
