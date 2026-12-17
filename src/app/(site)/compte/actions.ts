"use server";
import { revalidatePath } from "next/cache";
import { getMe } from "@/lib/auth";
import { idToEmail, validId } from "@/lib/ids";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Role } from "@/lib/types";

type Res = { error?: string; ok?: string };
const ROLES: Role[] = ["invite", "joueur", "mj"];

async function mjOnly() {
  const me = await getMe();
  return me?.role === "mj" ? me : null;
}

export async function createAccount(_: unknown, form: FormData): Promise<Res> {
  if (!(await mjOnly())) return { error: "Réservé au maître du jeu." };
  const username = String(form.get("username") ?? "").trim().toLowerCase();
  const name = String(form.get("name") ?? "").trim();
  const password = String(form.get("password") ?? "");
  const role = String(form.get("role") ?? "joueur") as Role;
  const character = String(form.get("character") ?? "");
  if (!validId(username)) return { error: "Identifiant invalide : lettres minuscules, chiffres, point ou tiret (2 à 32 caractères)." };
  if (!name) return { error: "Indiquez le nom affiché." };
  if (password.length < 8) return { error: "Le mot de passe doit faire au moins 8 caractères." };
  if (!ROLES.includes(role)) return { error: "Profil inconnu." };
  const admin = createAdminClient();
  const { data: exists } = await admin.from("profiles").select("id").eq("username", username).maybeSingle();
  if (exists) return { error: "Cet identifiant est déjà pris." };
  const { data, error } = await admin.auth.admin.createUser({ email: idToEmail(username), password, email_confirm: true });
  if (error || !data.user) return { error: "Création impossible : " + (error?.message ?? "erreur inconnue") };
  const { error: e2 } = await admin.from("profiles").insert({ id: data.user.id, username, display_name: name, role });
  if (e2) {
    await admin.auth.admin.deleteUser(data.user.id);
    return { error: "Création impossible : " + e2.message };
  }
  if (character && role === "joueur") await admin.from("characters").update({ player_id: data.user.id }).eq("id", character);
  revalidatePath("/compte/gestion");
  return { ok: `Compte « ${username} » créé. Transmettez l'identifiant et le mot de passe à ${name}.` };
}

export async function resetPassword(userId: string, password: string): Promise<Res> {
  if (!(await mjOnly())) return { error: "Réservé au maître du jeu." };
  if (password.length < 8) return { error: "Le mot de passe doit faire au moins 8 caractères." };
  const { error } = await createAdminClient().auth.admin.updateUserById(userId, { password });
  return error ? { error: error.message } : { ok: "Mot de passe réinitialisé." };
}

export async function setRole(userId: string, role: Role): Promise<Res> {
  const me = await mjOnly();
  if (!me) return { error: "Réservé au maître du jeu." };
  if (!ROLES.includes(role)) return { error: "Profil inconnu." };
  if (userId === me.id && role !== "mj") return { error: "Vous ne pouvez pas retirer votre propre rôle de maître du jeu." };
  const { error } = await createAdminClient().from("profiles").update({ role }).eq("id", userId);
  revalidatePath("/compte/gestion");
  return error ? { error: error.message } : { ok: "Profil modifié." };
}

/** Corrige le nom affiché d'un compte (l'identifiant de connexion ne change pas). */
export async function renameAccount(userId: string, name: string): Promise<Res> {
  if (!(await mjOnly())) return { error: "Réservé au maître du jeu." };
  const n = name.trim();
  if (!n) return { error: "Le nom affiché ne peut pas être vide." };
  if (n.length > 60) return { error: "Le nom affiché est trop long (60 caractères au plus)." };
  const { error } = await createAdminClient().from("profiles").update({ display_name: n }).eq("id", userId);
  if (error) return { error: error.message };
  revalidatePath("/compte/gestion");
  revalidatePath("/personnages", "layout");
  return { ok: `Nom modifié : ${n}.` };
}

/** Ajoute un personnage à un joueur (un joueur peut en avoir plusieurs). */
export async function linkCharacter(userId: string, characterId: string): Promise<Res> {
  if (!(await mjOnly())) return { error: "Réservé au maître du jeu." };
  if (!characterId) return {};
  const { error } = await createAdminClient().from("characters").update({ player_id: userId }).eq("id", characterId);
  if (error) return { error: error.message };
  revalidatePath("/compte/gestion");
  revalidatePath("/personnages", "layout");
  return { ok: "Personnage affilié." };
}

/** Retire un personnage à son joueur : le personnage reste, sans joueur. */
export async function unlinkCharacter(characterId: string): Promise<Res> {
  if (!(await mjOnly())) return { error: "Réservé au maître du jeu." };
  const { error } = await createAdminClient().from("characters").update({ player_id: null }).eq("id", characterId);
  if (error) return { error: error.message };
  revalidatePath("/compte/gestion");
  revalidatePath("/personnages", "layout");
  return { ok: "Personnage retiré du joueur." };
}

export async function deleteAccount(userId: string): Promise<Res> {
  const me = await mjOnly();
  if (!me) return { error: "Réservé au maître du jeu." };
  if (userId === me.id) return { error: "Vous ne pouvez pas supprimer votre propre compte." };
  const { error } = await createAdminClient().auth.admin.deleteUser(userId);
  revalidatePath("/compte/gestion");
  return error ? { error: error.message } : { ok: "Compte supprimé." };
}
