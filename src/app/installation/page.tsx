import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { InstallForm } from "./InstallForm";

export const metadata = { title: "Installation" };
export const dynamic = "force-dynamic";

export default async function Installation() {
  let count = 0;
  let configError = "";
  try {
    const r = await createAdminClient().from("profiles").select("id", { count: "exact", head: true });
    if (r.error) configError = r.error.message;
    count = r.count ?? 0;
  } catch (e) {
    configError = (e as Error).message;
  }
  if (!configError && count > 0) redirect("/");
  return (
    <div className="inst">
      <h1>Bienvenue dans Jamila</h1>
      {configError ? (
        <p className="err">
          Le site n&apos;arrive pas à joindre la base de données : {configError}. Vérifiez les variables de Supabase dans Vercel et que le
          script SQL a bien été exécuté.
        </p>
      ) : (
        <>
          <p>Créez le compte du maître du jeu. Il pourra ensuite créer les comptes des joueurs depuis la partie Compte.</p>
          <InstallForm />
        </>
      )}
    </div>
  );
}
