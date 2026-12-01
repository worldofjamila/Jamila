"use server";
import { createAdminClient } from "@/lib/supabase/admin";
import { idToEmail, validId } from "@/lib/ids";

export async function createFirstMj(_: unknown, form: FormData): Promise<{ error?: string; ok?: boolean }> {
  const admin = createAdminClient();
  const { count } = await admin.from("profiles").select("id", { count: "exact", head: true });
  if ((count ?? 0) > 0) return { error: "Le site a déjà un compte. Connectez-vous depuis la page d'accueil." };
  const username = String(form.get("username") ?? "").trim().toLowerCase();
  const name = String(form.get("name") ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (!validId(username)) return { error: "Identifiant invalide : lettres minuscules, chiffres, point ou tiret (2 à 32 caractères)." };
  if (!name) return { error: "Indiquez le nom affiché." };
  if (password.length < 8) return { error: "Le mot de passe doit faire au moins 8 caractères." };
  const { data, error } = await admin.auth.admin.createUser({ email: idToEmail(username), password, email_confirm: true });
  if (error || !data.user) return { error: "Création impossible : " + (error?.message ?? "erreur inconnue") };
  const { error: e2 } = await admin.from("profiles").insert({ id: data.user.id, username, display_name: name, role: "mj" });
  if (e2) {
    await admin.auth.admin.deleteUser(data.user.id);
    return { error: "Création impossible : " + e2.message };
  }
  return { ok: true };
}
