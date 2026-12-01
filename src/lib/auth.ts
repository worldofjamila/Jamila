import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile, Role } from "@/lib/types";

/** Profil de la personne connectée (ou null). Mis en cache pour la requête. */
export const getMe = cache(async (): Promise<Profile | null> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const uid = data?.claims?.sub;
  if (!uid) return null;
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", uid).maybeSingle();
  return (profile as Profile) ?? null;
});

/** Exige une connexion ; renvoie le profil. */
export async function requireMe(): Promise<Profile> {
  const me = await getMe();
  if (!me) redirect("/");
  return me;
}

export function can(me: Profile, roles: Role[]) {
  return roles.includes(me.role);
}
