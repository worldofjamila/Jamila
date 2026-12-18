"use client";
/* Gestion des catégories du sommaire de l'encyclopédie (MJ). */
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Section = { id: string; title: string; sort: number };
type Page = { id: string; title: string; section_id: string | null; published?: boolean };

export function Categories({ sections, pages }: { sections: Section[]; pages: Page[] }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [err, setErr] = useState("");
  const supabase = createClient();

  async function run(p: PromiseLike<{ error: { message: string } | null }>) {
    const { error } = await p;
    setErr(error ? error.message : "");
    router.refresh();
  }

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    const sort = sections.length ? Math.max(...sections.map((s) => s.sort)) + 1 : 0;
    await run(supabase.from("enc_sections").insert({ title: name.trim(), sort }));
    setName("");
  }

  async function move(i: number, d: -1 | 1) {
    const list = [...sections];
    const j = i + d;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    const res = await Promise.all(list.map((s, k) => supabase.from("enc_sections").update({ sort: k }).eq("id", s.id)));
    setErr(res.find((r) => r.error)?.error?.message ?? "");
    router.refresh();
  }

  async function movePage(list: Page[], i: number, d: -1 | 1) {
    const next = [...list];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    const res = await Promise.all(next.map((p, k) => supabase.from("enc_pages").update({ sort: k }).eq("id", p.id)));
    setErr(res.find((r) => r.error)?.error?.message ?? "");
    router.refresh();
  }

  async function remove(s: Section) {
    const n = pages.filter((p) => p.section_id === s.id).length;
    const msg = n ? `Supprimer la catégorie « ${s.title} » ? Ses ${n} page(s) ne seront pas supprimées : elles iront dans « Autres pages ».` : `Supprimer la catégorie « ${s.title} » ?`;
    if (!confirm(msg)) return;
    await run(supabase.from("enc_sections").delete().eq("id", s.id));
  }

  return (
    <>
      <div className="ph">
        <div>
          <h2>Catégories</h2>
          <p>Les catégories rassemblent les pages dans le sommaire de gauche. Vous pouvez aussi publier ou masquer chaque page.</p>
        </div>
      </div>
      {err && <p className="err">{err}</p>}

      <div className="rub-grid">
        <section className="card pad">
          <h3 className="rub-h">Catégories</h3>
          {sections.length === 0 && <p className="small muted">Aucune catégorie pour l&apos;instant.</p>}
          <ul className="rub-list">
            {sections.map((s, i) => (
              <li key={s.id}>
                <input
                  defaultValue={s.title}
                  aria-label="Nom de la catégorie"
                  onBlur={(e) => {
                    const v = e.target.value.trim();
                    if (v && v !== s.title) run(supabase.from("enc_sections").update({ title: v }).eq("id", s.id));
                  }}
                  onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
                />
                <span className="small muted">{pages.filter((p) => p.section_id === s.id).length} page(s)</span>
                <button className="btn g sm" title="Monter" disabled={i === 0} onClick={() => move(i, -1)}>
                  ↑
                </button>
                <button className="btn g sm" title="Descendre" disabled={i === sections.length - 1} onClick={() => move(i, 1)}>
                  ↓
                </button>
                <button className="btn g sm" title="Supprimer la catégorie" style={{ color: "#8a1f1f" }} onClick={() => remove(s)}>
                  ✕
                </button>
              </li>
            ))}
          </ul>
          <form className="rub-add" onSubmit={add}>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nouvelle catégorie, ex. Lieux, Religions, Bestiaire…" />
            <button className="btn p sm">Ajouter</button>
          </form>
        </section>

        <section className="card pad">
          <h3 className="rub-h">Pages de chaque catégorie</h3>
          {pages.length === 0 && <p className="small muted">Aucune page pour l&apos;instant.</p>}
          {[...sections.map((sec) => ({ id: sec.id, title: sec.title })), { id: "", title: "Autres pages" }].map((g) => {
            const known = (id: string | null) => !!id && sections.some((x) => x.id === id);
            const list = pages.filter((p) => (g.id ? p.section_id === g.id : !known(p.section_id)));
            if (!list.length) return null;
            return (
              <div key={g.id || "autres"} className="rub-grp">
                <h4>{g.title}</h4>
                <ul className="rub-pages">
                  {list.map((p, i) => (
                    <li key={p.id}>
                      <span>{p.title}</span>
                      {p.published !== undefined && (
                        <button
                          className={"btn g sm pub-toggle" + (p.published ? "" : " off")}
                          title={p.published ? "Visible par les joueurs et les invités. Cliquer pour la masquer." : "Visible seulement par le maître du jeu. Cliquer pour la publier."}
                          onClick={() => run(supabase.from("enc_pages").update({ published: !p.published }).eq("id", p.id))}
                        >
                          {p.published ? "Publiée" : "Non publiée"}
                        </button>
                      )}
                      <span className="rub-mv">
                        <button className="btn g sm" title="Monter" disabled={i === 0} onClick={() => movePage(list, i, -1)}>
                          ↑
                        </button>
                        <button className="btn g sm" title="Descendre" disabled={i === list.length - 1} onClick={() => movePage(list, i, 1)}>
                          ↓
                        </button>
                      </span>
                      <select
                        value={known(p.section_id) ? (p.section_id as string) : ""}
                        onChange={(e) => run(supabase.from("enc_pages").update({ section_id: e.target.value || null }).eq("id", p.id))}
                      >
                        <option value="">Autres pages</option>
                        {sections.map((x) => (
                          <option key={x.id} value={x.id}>
                            {x.title}
                          </option>
                        ))}
                      </select>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </section>
      </div>
    </>
  );
}
