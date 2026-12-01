"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/icons";
import { Modal } from "@/components/Modal";
import { createClient } from "@/lib/supabase/client";
import { pickFile, uploadImage } from "@/lib/upload";
import type { Story } from "@/lib/types";

export const STATUSES = ["En préparation", "En cours", "En pause", "Terminée"];

export function StoryForm({ story, onClose }: { story?: Story; onClose: () => void }) {
  const router = useRouter();
  const [f, setF] = useState({ title: story?.title ?? "", status: story?.status ?? "En préparation", summary: story?.summary ?? "", cover: story?.cover ?? "" });
  const [err, setErr] = useState("");
  const supabase = createClient();
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (story) {
      const { error } = await supabase.from("stories").update(f).eq("id", story.id);
      if (error) return setErr(error.message);
      await supabase.from("characters").update({ story_name: f.title }).eq("story_id", story.id);
      onClose();
      router.refresh();
    } else {
      const { data, error } = await supabase.from("stories").insert(f).select().single();
      if (error) return setErr(error.message);
      router.push(`/ecriture/${data.id}`);
      router.refresh();
    }
  }
  async function remove() {
    if (!story || !confirm(`Supprimer l'histoire « ${story.title} », son script et ses pages de notes ?`)) return;
    await supabase.from("stories").delete().eq("id", story.id);
    router.push("/ecriture");
    router.refresh();
  }
  return (
    <Modal title={story ? "Modifier l'histoire" : "Nouvelle histoire"} onClose={onClose}>
      <form onSubmit={save} style={{ display: "grid", gap: 12 }}>
        <label className="field">
          Titre
          <input required value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
        </label>
        <label className="field">
          État
          <select className="in" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>
            {STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label className="field">
          Résumé
          <textarea value={f.summary} onChange={(e) => setF({ ...f, summary: e.target.value })} />
        </label>
        <div className="acts">
          <button
            type="button"
            className="btn"
            onClick={async () => {
              const file = await pickFile();
              if (!file) return;
              try {
                const { path } = await uploadImage(file, "ecriture/couvertures");
                setF((v) => ({ ...v, cover: path }));
              } catch (x) {
                setErr((x as Error).message);
              }
            }}
          >
            <Icon id="i-img" />
            {f.cover ? "Changer l'illustration" : "Ajouter une illustration"}
          </button>
        </div>
        {err && <p className="err">{err}</p>}
        <div className="acts">
          <button className="btn p">{story ? "Enregistrer" : "Créer l'histoire"}</button>
          {story && (
            <button type="button" className="btn g" style={{ color: "#8a1f1f", marginLeft: "auto" }} onClick={remove}>
              Supprimer l&apos;histoire
            </button>
          )}
        </div>
      </form>
    </Modal>
  );
}
