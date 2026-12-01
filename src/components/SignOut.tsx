"use client";
import { createClient } from "@/lib/supabase/client";

export function SignOut({ className = "btn g sm" }: { className?: string }) {
  return (
    <button
      type="button"
      className={className}
      onClick={async () => {
        await createClient().auth.signOut();
        // Rechargement complet : aucune page de la session précédente ne reste en mémoire
        window.location.replace("/");
      }}
    >
      Fermer le livre
    </button>
  );
}
