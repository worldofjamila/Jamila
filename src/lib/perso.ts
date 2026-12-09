import "server-only";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Character, Profile } from "@/lib/types";

/** Charge un personnage et les droits de la personne connectée sur lui. */
export async function loadCharacter(me: Profile, id: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("characters").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const c = data as Character;
  const isMj = me.role === "mj";
  const isOwner = !!c.player_id && c.player_id === me.id;
  let playerName = "";
  if (c.player_id) {
    const { data: p } = await supabase.from("profiles").select("display_name").eq("id", c.player_id).maybeSingle();
    playerName = p?.display_name ?? "";
  }
  const dead = c.dead === true;
  // Un personnage mort reste consultable par les mêmes personnes, mais n'est plus modifiable par personne.
  return { supabase, c, isMj, isOwner, dead, canEdit: (isMj || isOwner) && !dead, canSeePrivate: isMj || isOwner, playerName };
}
