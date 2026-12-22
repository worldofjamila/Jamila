import "server-only";
import { createClient } from "@/lib/supabase/server";
import { fullName } from "@/lib/media";
import type { SideItem } from "@/components/Shell";
import type { Profile } from "@/lib/types";

export async function encSide(me: Profile): Promise<SideItem[]> {
  const supabase = await createClient();
  type P = { slug: string; title: string; section_id: string | null; published?: boolean };
  const [res, { data: sections }] = await Promise.all([
    supabase.from("enc_pages").select("slug, title, section_id, published").order("sort").order("title"),
    supabase.from("enc_sections").select("id, title").order("sort").order("created_at"),
  ]);
  // Tant que les scripts SQL n'ont pas été lancés dans Supabase, les colonnes published et section_id n'existent pas.
  let pages: P[] | null = res.data;
  if (res.error) {
    const r2 = await supabase.from("enc_pages").select("slug, title, section_id").order("sort").order("title");
    pages = r2.data;
    if (r2.error) {
      const { data } = await supabase.from("enc_pages").select("slug, title").order("sort").order("title");
      pages = (data ?? []).map((p) => ({ ...p, section_id: null }));
    }
  }
  const items: SideItem[] = [
    { h: "Encyclopédie" },
    { t: "Carte", href: "/encyclopedie/carte", i: "i-pin" },
    { t: "Frise chronologique", href: "/encyclopedie/frise", i: "i-time" },
  ];
  const link = (p: P): SideItem =>
    p.published === false
      ? { t: p.title, href: `/encyclopedie/pages/${p.slug}`, i: "i-lock", draft: true }
      : { t: p.title, href: `/encyclopedie/pages/${p.slug}`, i: "i-doc" };
  const ids = new Set((sections ?? []).map((x) => x.id));
  for (const sec of sections ?? []) {
    const list = (pages ?? []).filter((p) => p.section_id === sec.id);
    if (!list.length && me.role !== "mj") continue;
    items.push({ h: sec.title }, ...list.map(link));
  }
  const loose = (pages ?? []).filter((p) => !p.section_id || !ids.has(p.section_id));
  if (loose.length) items.push({ h: sections?.length ? "Autres pages" : "Pages" }, ...loose.map(link));
  if (me.role === "mj")
    items.push(
      { h: "Gestion" },
      { t: "Nouvelle page", href: "/encyclopedie/nouvelle", i: "i-plus" },
      { t: "Gérer les catégories", href: "/encyclopedie/categories", i: "i-edit" },
    );
  return items;
}

export async function ecrSide(): Promise<SideItem[]> {
  const supabase = await createClient();
  const [{ data: stories }, { data: pages }] = await Promise.all([
    supabase.from("stories").select("id, title").order("sort").order("created_at"),
    supabase.from("story_pages").select("id, story_id, title").order("sort").order("updated_at"),
  ]);
  const items: SideItem[] = [{ h: "Écriture" }, { t: "Toutes les histoires", href: "/ecriture", i: "i-ecr" }];
  (stories ?? []).forEach((s) => {
    items.push({ h: s.title });
    items.push({ t: "Script", href: `/ecriture/${s.id}`, i: "i-tree" });
    items.push({ t: "Galerie", href: `/ecriture/${s.id}/galerie`, i: "i-img" });
    (pages ?? [])
      .filter((p) => p.story_id === s.id)
      .forEach((p) => items.push({ t: p.title, href: `/ecriture/${s.id}/pages/${p.id}`, i: "i-doc" }));
  });
  return items;
}

export async function persoSide(me: Profile): Promise<SideItem[]> {
  const supabase = await createClient();
  const { data: chars } = await supabase.from("characters").select("*").order("sort").order("created_at");
  const items: SideItem[] = [{ h: "Personnages" }, { t: "Tous les personnages", href: "/personnages", i: "i-users" }];
  (chars ?? []).forEach((c) => {
    items.push({ h: (c.dead ? "✝ " : "") + fullName(c) });
    items.push({ t: c.firstname?.trim() || fullName(c), href: `/personnages/${c.id}`, i: "i-per" });
    if (me.role === "mj" || c.player_id === me.id) {
      items.push({ t: "Notes", href: `/personnages/${c.id}/notes`, i: "i-lock" });
      items.push({ t: "Inventaire", href: `/personnages/${c.id}/inventaire`, i: "i-lock" });
    }
  });
  return items;
}

export function compteSide(me: Profile): SideItem[] {
  const items: SideItem[] = [{ h: "Mon compte" }, { t: "Mot de passe", href: "/compte/mot-de-passe", i: "i-lock" }];
  if (me.role === "mj")
    items.push(
      { h: "Administration" },
      { t: "Création de compte", href: "/compte/creation", i: "i-plus" },
      { t: "Gestion des comptes", href: "/compte/gestion", i: "i-users" },
      { t: "Journal des joueurs", href: "/compte/journal", i: "i-time" },
    );
  return items;
}
