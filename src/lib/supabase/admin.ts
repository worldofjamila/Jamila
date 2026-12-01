import "server-only";
import { createClient } from "@supabase/supabase-js";

/** Client avec tous les droits : à n'utiliser que côté serveur, après avoir vérifié le rôle. */
export function createAdminClient() {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) throw new Error("La variable SUPABASE_SECRET_KEY n'est pas configurée.");
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
