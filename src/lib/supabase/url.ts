/**
 * Adresse du projet Supabase, nettoyée : on ne garde que « https://xxxx.supabase.co »,
 * même si la variable a été collée avec /rest/v1, un slash final ou des espaces.
 */
export function supabaseUrl(): string {
  const raw = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim().replace(/^["']|["']$/g, "");
  try {
    return new URL(raw).origin;
  } catch {
    return raw;
  }
}
