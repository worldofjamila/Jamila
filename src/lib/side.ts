import "server-only";
import { createClient } from "@/lib/supabase/server";
import { fullName } from "@/lib/media";
import type { SideItem } from "@/components/Shell";
import type { Profile } from "@/lib/types";

export async function encSide(me: Profile, active: string): Promise<SideItem[]> {
  const supabase = await createClient();
  const { data: pages } = await supabase.from("enc_pages").select("slug, title").order("sort").order("title");
  const items: SideItem[] = [
    { h: "Encyclopédie" },
    { t: "Carte", href: "/encyclopedie/carte", i: "i-pin" },
    { t: "Frise chronologique", href: "/encyclopedie/frise", i: "i-time" },
    { h: "Pages" },
    ...(pages ?? []).map((p) => ({ t: p.title, href: `/encyclopedie/pages/${p.slug}`, i: "i-doc" })),
  ];
  if (me.role === "mj") items.push({ t: "Nouvelle page", href: "/encyclopedie/nouvelle", i: "i-plus" });
  return mark(items, active);
}

export async function ecrSide(active: string): Promise<SideItem[]> {
  const supabase = await createClient();
  const [{ data: stories }, { data: pages }] = await Promise.all([
    supabase.from("stories").select("id, title").order("sort").order("created_at"),
    supabase.from("story_pages").select("id, story_id, title").order("sort").order("updated_at"),
  ]);
  const items: SideItem[] = [{ h: "Écriture" }, { t: "Toutes les histoires", href: "/ecriture", i: "i-ecr" }];
  (stories ?? []).forEach((s) => {
    items.push({ h: s.title });
    items.push({ t: "Script", href: `/ecriture/${s.id}`, i: "i-tree" });
    (pages ?? [])
      .filter((p) => p.story_id === s.id)
      .forEach((p) => items.push({ t: p.title, href: `/ecriture/${s.id}/pages/${p.id}`, i: "i-doc" }));
  });
  return mark(items, active);
}

export async function persoSide(me: Profile, active: string): Promise<SideItem[]> {
  const supabase = await createClient();
  const { data: chars } = await supabase.from("characters").select("id, firstname, lastname, player_id").order("sort").order("created_at");
  const items: SideItem[] = [{ h: "Personnages" }, { t: "Tous les personnages", href: "/personnages", i: "i-users" }];
  (chars ?? []).forEach((c) => {
    items.push({ h: fullName(c) });
    items.push({ t: "Fiche", href: `/personnages/${c.id}`, i: "i-per" });
    if (me.role === "mj" || c.player_id === me.id) {
      items.push({ t: "Notes", href: `/personnages/${c.id}/notes`, i: "i-lock" });
      items.push({ t: "Inventaire", href: `/personnages/${c.id}/inventaire`, i: "i-lock" });
    }
  });
  return mark(items, active);
}

export function compteSide(me: Profile, active: string): SideItem[] {
  const items: SideItem[] = [{ h: "Mon compte" }, { t: "Mot de passe", href: "/compte/mot-de-passe", i: "i-lock" }];
  if (me.role === "mj")
    items.push(
      { h: "Administration" },
      { t: "Création de compte", href: "/compte/creation", i: "i-plus" },
      { t: "Gestion des comptes", href: "/compte/gestion", i: "i-users" },
    );
  return mark(items, active);
}

function mark(items: SideItem[], active: string) {
  return items.map((x) => ("href" in x && x.href === active ? { ...x, on: true } : x));
}
