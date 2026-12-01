/** Les comptes se connectent avec un identifiant ; Supabase demande une adresse : on en fabrique une interne. */
export const ID_DOMAIN = "jamila.local";
export function idToEmail(id: string) {
  return `${id.trim().toLowerCase()}@${ID_DOMAIN}`;
}
export function validId(id: string) {
  return /^[a-z0-9][a-z0-9._-]{1,31}$/.test(id.trim().toLowerCase());
}
