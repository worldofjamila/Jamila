"use client";
/* Galerie d'images d'une histoire, côté écriture (maître du jeu). */
import { useState } from "react";
import { StoryTabs } from "@/components/ecr/StoryTabs";
import { ImageGallery } from "@/components/ImageGallery";
import { createClient } from "@/lib/supabase/client";
import { uploadImage } from "@/lib/upload";
import type { Story, StoryImage } from "@/lib/types";

export function StoryGallery({ story, images: initial, firstPage, missing }: { story: Story; images: StoryImage[]; firstPage?: string; missing: boolean }) {
  const [images, setImages] = useState(initial);
  const supabase = createClient();
  return (
    <>
      <div className="crumb">
        Écriture / {story.title} / <b>Galerie</b>
      </div>
      <div className="ph">
        <div>
          <h2>Galerie</h2>
          <p>Visible par vous seul. Depuis le mode « En jeu », vous pouvez envoyer une image à un ou plusieurs personnages.</p>
        </div>
        <div className="acts">
          <StoryTabs storyId={story.id} firstPage={firstPage} on="galerie" />
        </div>
      </div>
      {missing ? (
        <p className="err">La galerie n&apos;est pas encore installée : lancez le script SQL « galerie d&apos;histoire » dans Supabase.</p>
      ) : (
        <ImageGallery
          items={images}
          canEdit
          captionHint="Titre de l'image (vu par vous seul)…"
          removeHint="Les joueurs qui l'ont déjà reçue la gardent dans leurs notes."
          onAdd={async (f) => {
            const { path } = await uploadImage(f, `ecriture/${story.id}`);
            const { data, error } = await supabase.from("story_images").insert({ story_id: story.id, path }).select("*").single();
            if (error) throw error;
            setImages((x) => [...x, data as StoryImage]);
          }}
          onCaption={async (id, caption) => {
            const { error } = await supabase.from("story_images").update({ caption }).eq("id", id);
            if (error) throw error;
            setImages((x) => x.map((i) => (i.id === id ? { ...i, caption } : i)));
          }}
          onRemove={async (img) => {
            const { data: sent, error: e1 } = await supabase.from("image_sends").select("id").eq("path", img.path).limit(1);
            if (e1) throw e1;
            const { error } = await supabase.from("story_images").delete().eq("id", img.id);
            if (error) throw error;
            // Le fichier d'une image déjà envoyée sert encore à la galerie des joueurs : on le garde.
            if (!sent.length) await supabase.storage.from("media").remove([img.path]);
            setImages((x) => x.filter((i) => i.id !== img.id));
          }}
        />
      )}
    </>
  );
}
