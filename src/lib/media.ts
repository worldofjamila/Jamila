/** Adresse d'affichage d'une image : fichier du site (/tex/...), lien externe ou fichier stocké dans Supabase. */
export function mediaUrl(path: string | null | undefined): string {
  if (!path) return "";
  if (path.startsWith("/") || path.startsWith("http")) return path;
  return `/api/media/${path.split("/").map(encodeURIComponent).join("/")}`;
}

export function initials(name: string) {
  const n = name.trim();
  return n ? n.slice(0, 2).charAt(0).toUpperCase() + n.slice(1, 2) : "?";
}

export function fullName(c: { firstname: string; lastname: string }) {
  const last = c.lastname ? c.lastname.charAt(0).toUpperCase() + c.lastname.slice(1).toLowerCase() : "";
  return `${c.firstname} ${last}`.trim() || "Personnage sans nom";
}

export const ROLE_LABEL: Record<string, [string, string]> = {
  invite: ["Invité", "badge"],
  joueur: ["Joueur", "badge b"],
  mj: ["Maître du jeu", "badge k"],
};

export function slugify(s: string) {
  return (
    s
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "page"
  );
}

export function timeAgo(iso: string | null) {
  if (!iso) return "jamais";
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 90) return "à l'instant";
  if (s < 3600) return `il y a ${Math.round(s / 60)} min`;
  if (s < 86400) return `il y a ${Math.round(s / 3600)} h`;
  const d = Math.round(s / 86400);
  return d === 1 ? "hier" : `il y a ${d} j`;
}

/** « de Thomas » / « d'Aldric » */
export function de(name: string) {
  return /^[aeiouyhàâäéèêëîïôöùûü]/i.test(name) ? `d'${name}` : `de ${name}`;
}
