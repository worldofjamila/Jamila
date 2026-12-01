import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginBook } from "@/components/LoginBook";
import { getMe } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

export const metadata = { title: "Connexion" };

async function hasAccounts() {
  try {
    const { count } = await createAdminClient().from("profiles").select("id", { count: "exact", head: true });
    return (count ?? 0) > 0;
  } catch {
    return true;
  }
}

export default async function Connexion() {
  if (await getMe()) redirect("/accueil");
  const ready = await hasAccounts();
  return (
    <>
      <LoginBook />
      {!ready && (
        <Link href="/installation" className="first-run">
          Première visite : créer le compte du maître du jeu →
        </Link>
      )}
    </>
  );
}
