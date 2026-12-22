"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Art } from "@/components/Art";
import { Icon } from "@/components/icons";
import { RichText } from "@/components/RichText";
import { RepertoireLayout } from "@/components/ecr/Repertoire";
import { createClient } from "@/lib/supabase/client";
import type { Repertoire } from "@/lib/repertoire";
import type { ScriptNode, Story, StoryPage } from "@/lib/types";

type Props = { story: Story; pages: StoryPage[]; page: StoryPage | null; nodes: ScriptNode[]; rep: Repertoire };

export function StoryPageEditor({ story, pages, page, nodes, rep }: Props) {
  const router = useRouter();
  const [p, setP] = useState(page);
  const [lists, setLists] = useState(rep.lists);
  const [err, setErr] = useState("");
  const supabase = createClient();

  async function create() {
    const { data, error } = await supabase
      .from("story_pages")
      .insert({ story_id: story.id, title: "Nouvelle page", sort: pages.length })
      .select()
      .single();
    if (error) return setErr(error.message);
    router.push(`/ecriture/${story.id}/pages/${data.id}`);
    router.refresh();
  }
  async function patch(v: Partial<StoryPage>) {
    if (!p) return;
    setP({ ...p, ...v });
    const { error } = await supabase.from("story_pages").update({ ...v, updated_at: new Date().toISOString() }).eq("id", p.id);
    if (error) throw new Error(error.message);
  }
  async function remove() {
    if (!p || !confirm(`Supprimer la page « ${p.title} » ?`)) return;
    await supabase.from("story_pages").delete().eq("id", p.id);
    router.push(`/ecriture/${story.id}`);
    router.refresh();
  }
  const nodeLabel = (n: ScriptNode) => {
    const parent = nodes.find((x) => x.id === n.parent_id);
    return parent ? `${parent.title} › ${n.title}` : n.title;
  };

  return (
    <>
      <div className="crumb">
        Écriture / {story.title} / Notes / <b>{p?.title ?? "Nouvelle page"}</b>
      </div>
      <div className="ph">
        <div>
          <h2>{p?.title ?? "Notes illustrées"}</h2>
          <p>{p ? `Page de notes${p.subtitle ? " · " + p.subtitle : ""}` : "Aucune page de notes pour cette histoire."}</p>
        </div>
        <div className="acts">
          <div className="tabs">
            <Link href={`/ecriture/${story.id}`}>Script</Link>
            <a className="on">Notes illustrées</a>
          </div>
          <button className="btn" onClick={create}>
            <Icon id="i-plus" />
            Page
          </button>
        </div>
      </div>
      {err && <p className="err">{err}</p>}
      {pages.length > 0 && (
        <div className="thumbs">
          {pages.map((x) => (
            <Link
              key={x.id}
              href={`/ecriture/${story.id}/pages/${x.id}`}
              className="card"
              style={x.id === p?.id ? { borderColor: "var(--ink)", boxShadow: "inset 0 0 0 1px var(--ink)" } : undefined}
            >
              <Art seed={x.id} />
              <div className="lbl">
                {x.title}
                <small>{x.subtitle}</small>
              </div>
            </Link>
          ))}
        </div>
      )}
      {p && (
        <div className="card" key={p.id}>
          <div className="pagemeta">
            <label className="field">
              Titre
              <input defaultValue={p.title} onBlur={(e) => e.target.value.trim() && e.target.value !== p.title && patch({ title: e.target.value.trim() }).then(() => router.refresh()).then(() => router.refresh())} />
            </label>
            <label className="field">
              Sous-titre
              <input defaultValue={p.subtitle} placeholder="ex. Acte II" onBlur={(e) => e.target.value !== p.subtitle && patch({ subtitle: e.target.value })} />
            </label>
            <label className="field">
              Scène liée
              <select className="in" defaultValue={p.node_id ?? ""} onChange={(e) => patch({ node_id: e.target.value || null })}>
                <option value="">Aucune</option>
                {nodes.map((n) => (
                  <option key={n.id} value={n.id}>
                    {nodeLabel(n)}
                  </option>
                ))}
              </select>
            </label>
            <button className="btn g" style={{ color: "#8a1f1f", alignSelf: "end" }} onClick={remove}>
              Supprimer
            </button>
          </div>
          <RepertoireLayout storyId={story.id} rep={{ ...rep, lists }} onLists={setLists}>
            <RichText value={p.content} editable folder={`ecriture/${story.id}`} placeholder="Notes, descriptions, images de repérage…" onSave={(html) => patch({ content: html })} />
          </RepertoireLayout>
        </div>
      )}
      {!p && (
        <div className="card empty-state">
          <button className="btn p" onClick={create}>
            Créer la première page de notes
          </button>
        </div>
      )}
    </>
  );
}
