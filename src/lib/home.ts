import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";

/** Données de l'accueil : joueurs (pour le MJ), post-it visibles, nom du MJ. */
export async function loadHome(me: Profile) {
  const supabase = await createClient();
  const [{ data: profiles }, { data: postits }] = await Promise.all([
    supabase.from("profiles").select("id, display_name, role").order("display_name"),
    supabase.from("postits").select("target, body"),
  ]);
  const players = (profiles ?? []).filter((p) => p.role === "joueur").map((p) => ({ id: p.id, display_name: p.display_name }));
  const mj = (profiles ?? []).find((p) => p.role === "mj");
  const map: Record<string, string> = {};
  (postits ?? []).forEach((p) => (map[p.target] = p.body));
  return { me, players, postits: map, mjName: mj?.display_name ?? "le MJ" };
}
