"use client";
/* Mode « En jeu » d'un scénario : la galerie de l'histoire, et l'envoi d'une image aux personnages. */
import { useCallback, useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { ZoomViewer } from "@/components/ZoomViewer";
import { fullName, mediaUrl } from "@/lib/media";
import { createClient } from "@/lib/supabase/client";
import type { ImageSend, PlayerChar, StoryImage } from "@/lib/types";

export function PlayImages({ storyId, players }: { storyId: string; players: PlayerChar[] }) {
  const [images, setImages] = useState<StoryImage[] | null>(null);
  const [err, setErr] = useState("");
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    createClient()
      .from("story_images")
      .select("*")
      .eq("story_id", storyId)
      .order("created_at")
      .then(({ data, error }) => {
        if (error) setErr("Le script SQL « galerie d'histoire » n'a pas encore été lancé dans Supabase, ou la galerie est injoignable.");
        setImages((data ?? []) as StoryImage[]);
      });
  }, [storyId]);

  const list = images ?? [];
  const idx = list.findIndex((x) => x.id === open);
  const close = useCallback(() => setOpen(null), []);
  const name = (i: number) => list[i].caption || `Image ${i + 1}`;

  return (
    <section className="mg" aria-label="Images">
      <header className="mg-h">
        <h3>Images</h3>
        <span>{images ? `${list.length} image${list.length > 1 ? "s" : ""}` : "Chargement…"}</span>
      </header>
      {err && <p className="mg-err">{err}</p>}
      <ul className="mg-grid">
        {list.map((m, i) => (
          <li key={m.id}>
            <button type="button" className="mg-card" onClick={() => setOpen(m.id)} style={{ ["--c" as string]: "#95B1C6" }}>
              <span className="mg-img">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={mediaUrl(m.path)} alt="" loading="lazy" />
              </span>
              <span className="mg-lbl">
                <b>{name(i)}</b>
              </span>
            </button>
          </li>
        ))}
        {images && !err && !list.length && <li className="mg-empty">Aucune image. Ajoutez-les dans l&apos;écriture de l&apos;histoire, onglet Galerie.</li>}
      </ul>
      {idx >= 0 && (
        <ZoomViewer
          key={list[idx].id}
          label={name(idx)}
          eyebrow={`Image ${idx + 1} sur ${list.length}`}
          title={name(idx)}
          src={mediaUrl(list[idx].path)}
          closeLabel="Toutes les images"
          onClose={close}
          onPrev={idx > 0 ? () => setOpen(list[idx - 1].id) : undefined}
          onNext={idx < list.length - 1 ? () => setOpen(list[idx + 1].id) : undefined}
        >
          <SendPanel img={list[idx]} players={players} />
        </ZoomViewer>
      )}
    </section>
  );
}

function SendPanel({ img, players }: { img: StoryImage; players: PlayerChar[] }) {
  const [to, setTo] = useState<Set<string>>(new Set());
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [sends, setSends] = useState<ImageSend[]>([]);

  // Sans joueur, personne ne la verrait ; mort, le personnage n'a plus de mode « En jeu ».
  const able = players.filter((p) => p.c.player_id && !p.c.dead);
  const all = able.length > 0 && able.every((p) => to.has(p.c.id));

  const refresh = useCallback(
    () =>
      createClient()
        .from("image_sends")
        .select("*")
        .eq("path", img.path)
        .order("created_at", { ascending: false })
        .limit(12)
        .then(({ data }) => data && setSends(data as ImageSend[])),
    [img.path],
  );
  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 8000); // pour voir passer les « vue »
    return () => clearInterval(t);
  }, [refresh]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { data, error } = await createClient().rpc("send_image", { p_image: img.id, p_characters: [...to], p_comment: comment });
    setBusy(false);
    if (error) return setMsg({ ok: false, t: "Non envoyée : " + error.message });
    setMsg({ ok: true, t: `Envoyée à ${data} personnage${data > 1 ? "s" : ""}.` });
    setTo(new Set());
    setComment("");
    refresh();
  }
  const toggle = (id: string) => setTo((s) => (s.has(id) ? s.delete(id) : s.add(id), new Set(s)));
  const who = (s: ImageSend) => {
    const p = players.find((x) => x.c.id === s.character_id);
    return p ? fullName(p.c) : "Ancien personnage";
  };

  return (
    <form className="mg-send" onSubmit={send} aria-label="Envoyer l'image">
      <h4>Envoyer aux personnages</h4>
      {able.length ? (
        <>
          <div className="mg-to">
            {able.map(({ c, player }) => (
              <label key={c.id}>
                <input type="checkbox" checked={to.has(c.id)} onChange={() => toggle(c.id)} />
                <span>
                  {fullName(c)}
                  {player && <small> {player}</small>}
                </span>
              </label>
            ))}
            {able.length > 1 && (
              <button type="button" className="mg-all" onClick={() => setTo(all ? new Set() : new Set(able.map((p) => p.c.id)))}>
                {all ? "Tout décocher" : "Tout cocher"}
              </button>
            )}
          </div>
          <textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={3} maxLength={1000} placeholder="Commentaire (facultatif), vu par les joueurs…" aria-label="Commentaire" />
          <button type="submit" className="btn mg-go" disabled={busy || !to.size}>
            <Icon id="i-mail" />
            {busy ? "Envoi…" : "Envoyer"}
          </button>
        </>
      ) : (
        <p>Aucun personnage de cette histoire n&apos;a de joueur.</p>
      )}
      {msg && (
        <p role="status" className={msg.ok ? "mg-ok" : "mg-err"}>
          {msg.t}
        </p>
      )}
      {sends.length > 0 && (
        <ul className="mg-sent" aria-label="Déjà envoyée à">
          {sends.map((s) => (
            <li key={s.id}>
              <span>{who(s)}</span>
              <small>{s.seen_at ? "vue" : "pas encore vue"}</small>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}
