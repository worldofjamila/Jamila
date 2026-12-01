"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { slugify } from "@/lib/media";

export function NewEncPage() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [err, setErr] = useState("");
  async function create(e: React.FormEvent) {
    e.preventDefault();
    const supabase = createClient();
    let slug = slugify(title);
    const { data: same } = await supabase.from("enc_pages").select("slug").like("slug", `${slug}%`);
    if (same?.some((s) => s.slug === slug)) slug = `${slug}-${(same?.length ?? 0) + 1}`;
    const { error } = await supabase.from("enc_pages").insert({ title: title.trim(), slug });
    if (error) return setErr(error.message);
    router.push(`/encyclopedie/pages/${slug}?modifier=1`);
    router.refresh();
  }
  return (
    <>
      <div className="ph">
        <div>
          <h2>Nouvelle page</h2>
          <p>Une page illustrée de l&apos;encyclopédie, visible par tous les profils.</p>
        </div>
      </div>
      <form className="card form" onSubmit={create}>
        <label className="field">
          Titre de la page
          <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="ex. Les Cinq Maisons" />
        </label>
        {err && <p className="err">{err}</p>}
        <div className="acts">
          <button className="btn p">Créer et commencer à écrire</button>
        </div>
      </form>
    </>
  );
}
