/* Journal des modifications des joueurs : mise en mots des changements enregistrés par la base. */
import { SKILLS, STATS } from "@/lib/skills";

export type JournalTarget = "fiche" | "bourse" | "notes" | "galerie";
export type JournalAction = "modif" | "ajout" | "suppression";
type Change = { o?: unknown; n?: unknown };

export type JournalRow = {
  id: number;
  at: string;
  last_at: string;
  actor_id: string | null;
  actor_name: string;
  character_id: string | null;
  character_name: string;
  target: JournalTarget;
  row_key: string;
  action: JournalAction;
  changes: Record<string, Change>;
};

/** Une ligne lisible : libellé, et soit un résumé court, soit un texte avant/après. */
export type JournalLine = { label: string; text: string; before?: string; after?: string };

export const TARGET_LABEL: Record<JournalTarget, string> = {
  fiche: "Fiche",
  bourse: "Bourse et inventaire",
  notes: "Carnet de notes",
  galerie: "Galerie",
};

const LABELS: Record<string, string> = {
  firstname: "Prénom",
  lastname: "Nom",
  title: "Titre",
  birth: "Naissance",
  sex: "Sexe",
  magic: "Magie",
  religion: "Religion",
  portrait: "Portrait",
  history: "Histoire",
  stats: "Caractéristiques",
  exp: "Compétences",
  aptitudes: "Aptitudes",
  hp_cur: "Points de vie",
  hp_max: "Points de vie (max.)",
  mana_cur: "Mana",
  mana_max: "Mana (max.)",
  maladies: "Maladies",
  maledictions: "Malédictions",
  crystal: "Cristaux",
  gold: "Pièces d'or",
  silver: "Pièces d'argent",
  bronze: "Pièces de bronze",
  inventory: "Inventaire",
  content: "Notes",
  pages: "Notes",
  caption: "Légende",
  path: "Image",
};

// Colonnes techniques, jamais affichées
const HIDDEN = new Set(["id", "character_id", "player_id", "story_id", "story_name", "dead"]);
// Textes longs : on montre l'extrait modifié plutôt que tout le texte
const LONG = new Set(["history", "content"]);

const q = (s: string) => `« ${s} »`;
const str = (v: unknown) => (v == null ? "" : String(v));
const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
const signed = (d: number) => (d > 0 ? `+${d}` : `${d}`);

/** Texte brut d'un contenu HTML (notes, histoire). */
export function plain(html: string) {
  return html
    .replace(/<img[^>]*>/gi, " [image] ")
    .replace(/<(br|\/p|\/h\d|\/li|\/div|\/tr)[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n")
    .trim();
}

/** Isole la partie modifiée d'un texte (début et fin communs retirés), avec un peu de contexte. */
export function excerpt(a: string, b: string, ctx = 40) {
  let s = 0;
  while (s < a.length && s < b.length && a[s] === b[s]) s++;
  let e = 0;
  while (e < a.length - s && e < b.length - s && a[a.length - 1 - e] === b[b.length - 1 - e]) e++;
  const cut = (t: string) => {
    const from = Math.max(0, s - ctx);
    const to = Math.min(t.length, t.length - e + ctx);
    return (from > 0 ? "…" : "") + t.slice(from, to) + (to < t.length ? "…" : "");
  };
  return { before: cut(a), after: cut(b) };
}

function skillName(code: string) {
  const [i, j] = code.split("-").map(Number);
  return SKILLS[i]?.[j] ?? SKILLS[j]?.[i] ?? code;
}

function listDiff(o: string[], n: string[]) {
  return { added: n.filter((x) => !o.includes(x)), removed: o.filter((x) => !n.includes(x)) };
}

function describeField(key: string, c: Change, action: JournalAction): JournalLine[] {
  const label = LABELS[key] ?? key;
  const { o, n } = c;

  if (key === "stats") {
    const a = arr<number>(o),
      b = arr<number>(n);
    return STATS.flatMap(([name], i) => (a[i] !== b[i] ? [{ label: name, text: `${a[i] ?? "?"} → ${b[i] ?? "?"}` }] : []));
  }
  if (key === "exp") {
    const a = arr<string>(o),
      b = arr<string>(n);
    const { added, removed } = listDiff(a, b);
    const out: JournalLine[] = [];
    for (const x of removed) if (!x.startsWith("m:")) out.push({ label: skillName(x), text: "case « exp. » décochée" });
    for (const x of added) if (!x.startsWith("m:")) out.push({ label: skillName(x), text: "case « exp. » cochée" });
    // bonus/malus propres à une case : « m:0-3:+5 »
    const modOf = (list: string[], code: string) => list.find((x) => x.startsWith(`m:${code}:`))?.split(":")[2] ?? "0";
    const codes = new Set([...added, ...removed].filter((x) => x.startsWith("m:")).map((x) => x.split(":")[1]));
    codes.forEach((code) => out.push({ label: skillName(code), text: `bonus/malus ${modOf(a, code)} → ${modOf(b, code)}` }));
    return out;
  }
  if (key === "aptitudes") {
    const names = (v: unknown) => arr<{ n: string }>(v).map((x) => x.n);
    const { added, removed } = listDiff(names(o), names(n));
    return [
      ...added.map((x) => ({ label, text: `ajout de ${q(x)}` })),
      ...removed.map((x) => ({ label, text: `retrait de ${q(x)}` })),
    ];
  }
  if (key === "maladies" || key === "maledictions") {
    const { added, removed } = listDiff(arr<string>(o), arr<string>(n));
    return [
      ...added.map((x) => ({ label, text: `ajout de ${q(x)}` })),
      ...removed.map((x) => ({ label, text: `retrait de ${q(x)}` })),
    ];
  }
  if (key === "inventory") {
    type It = { n: string; q: number; d: string; k?: string };
    const all = { a: arr<It>(o), b: arr<It>(n) };
    // Poches : lignes { k: "poche" } ; chaque objet est dans la dernière poche qui le précède.
    const pocketsOf = (l: It[]) => {
      let cur = "";
      return l.map((x) => (x.k === "poche" ? ((cur = x.n), null) : cur));
    };
    const pa = pocketsOf(all.a),
      pb = pocketsOf(all.b);
    const a = all.a.filter((x) => x.k !== "poche"),
      b = all.b.filter((x) => x.k !== "poche");
    const wa = pa.filter((x): x is string => x !== null),
      wb = pb.filter((x): x is string => x !== null);
    const out: JournalLine[] = [];
    const na = all.a.filter((x) => x.k === "poche").map((x) => x.n),
      nb = all.b.filter((x) => x.k === "poche").map((x) => x.n);
    const pd = listDiff(na, nb);
    if (pd.added.length === 1 && pd.removed.length === 1) out.push({ label: "Inventaire", text: `poche ${q(pd.removed[0])} renommée ${q(pd.added[0])}` });
    else {
      pd.added.forEach((x) => out.push({ label: "Inventaire", text: `nouvelle poche ${q(x)}` }));
      pd.removed.forEach((x) => out.push({ label: "Inventaire", text: `poche ${q(x)} supprimée` }));
    }
    const used = new Set<number>();
    for (const it of b) {
      const k = a.findIndex((x, i) => !used.has(i) && x.n === it.n);
      if (k < 0) {
        out.push({ label: "Inventaire", text: `ajout de ${q(it.n || "objet sans nom")} (×${it.q})` });
        continue;
      }
      used.add(k);
      const was = a[k];
      const from = wa[k],
        to = wb[b.indexOf(it)];
      if (from !== to && !(pd.added.length === 1 && pd.removed.length === 1 && from === pd.removed[0] && to === pd.added[0]))
        out.push({ label: "Inventaire", text: `${q(it.n)} rangé ${to ? `dans ${q(to)}` : "sur soi"}` });
      if (was.q !== it.q) out.push({ label: "Inventaire", text: `${q(it.n)} : ${was.q} → ${it.q} (${signed(it.q - was.q)})` });
      if ((was.d ?? "") !== (it.d ?? "")) out.push({ label: "Inventaire", text: `description de ${q(it.n)}`, before: was.d, after: it.d });
    }
    a.forEach((x, i) => !used.has(i) && out.push({ label: "Inventaire", text: `retrait de ${q(x.n || "objet sans nom")} (×${x.q})` }));
    return out;
  }
  if (key === "pages") {
    // Carnet en plusieurs pages : une ligne par page ajoutée, renommée, modifiée ou supprimée.
    type P = { id: string; t: string; c: string };
    const a = arr<P>(o),
      b = arr<P>(n);
    const out: JournalLine[] = [];
    for (const p of b) {
      const was = a.find((x) => x.id === p.id);
      const lbl = `Notes · ${p.t}`;
      if (!was) {
        if (a.length) out.push({ label: "Notes", text: `nouvelle page ${q(p.t)}` });
        if (plain(p.c)) out.push({ label: lbl, text: "texte écrit", after: excerpt("", plain(p.c)).after });
        continue;
      }
      if (was.t !== p.t) out.push({ label: "Notes", text: `page ${q(was.t)} renommée ${q(p.t)}` });
      const x = plain(was.c ?? ""),
        y = plain(p.c ?? "");
      if (x !== y) {
        const ex = excerpt(x, y);
        out.push({ label: lbl, text: `texte modifié (${signed(y.length - x.length)} caractères)`, before: ex.before, after: ex.after });
      }
    }
    a.forEach((p) => !b.some((x) => x.id === p.id) && out.push({ label: "Notes", text: `page ${q(p.t)} supprimée` }));
    return out;
  }
  if (key === "portrait") return [{ label, text: n ? "nouveau portrait" : "portrait retiré" }];
  if (key === "path") return [{ label, text: action === "suppression" ? "image supprimée" : "image ajoutée" }];

  if (typeof o === "number" || typeof n === "number") {
    if (o == null) return [{ label, text: str(n) }];
    if (n == null) return [{ label, text: `${str(o)} (supprimé)` }];
    return [{ label, text: `${o} → ${n} (${signed(Number(n) - Number(o))})` }];
  }

  const a = LONG.has(key) ? plain(str(o)) : str(o);
  const b = LONG.has(key) ? plain(str(n)) : str(n);
  if (a === b) return [];
  if (LONG.has(key) || a.length > 80 || b.length > 80) {
    const diff = b.length - a.length;
    const sum = action === "ajout" ? "texte écrit" : action === "suppression" ? "texte supprimé" : `texte modifié (${signed(diff)} caractères)`;
    const ex = excerpt(a, b);
    return [{ label, text: sum, before: action === "ajout" ? undefined : ex.before, after: action === "suppression" ? undefined : ex.after }];
  }
  if (action === "ajout") return b ? [{ label, text: q(b) }] : [];
  if (action === "suppression") return a ? [{ label, text: q(a) }] : [];
  return [{ label, text: `${a ? q(a) : "(vide)"} → ${b ? q(b) : "(vide)"}` }];
}

/** Toutes les lignes lisibles d'une entrée du journal. */
export function describe(row: JournalRow): JournalLine[] {
  const keys = Object.keys(row.changes ?? {}).filter((k) => !HIDDEN.has(k));
  // ordre stable : celui des libellés, puis le reste
  const order = Object.keys(LABELS);
  keys.sort((a, b) => (order.indexOf(a) + 1 || 999) - (order.indexOf(b) + 1 || 999));
  const lines = keys.flatMap((k) => describeField(k, row.changes[k], row.action));
  if (row.target === "galerie" && row.action === "modif" && !lines.length) return [{ label: "Image", text: "modifiée" }];
  return lines;
}

export const ACTION_LABEL: Record<JournalAction, string> = { modif: "a modifié", ajout: "a ajouté", suppression: "a supprimé" };
