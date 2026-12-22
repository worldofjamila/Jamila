/* Répertoire d'une histoire : personnages du MJ, objets et lieux (les mêmes listes dans l'écriture et dans le mode « En jeu »). */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Character, CharacterPrivate, PlayerChar, ScenarioCharacter, ScenarioThing } from "@/lib/types";

export type ListKind = "perso" | "objet" | "lieu";
/** Ce qu'un lien dans le texte peut désigner : une ligne du répertoire, ou un personnage joueur (pj). */
export type RefKind = ListKind | "pj";

export type Col = "domain" | "country" | "name" | "firstname" | "role" | "grp" | "state" | "category" | "holder" | "description";
/** Ligne d'une des trois listes : seules les colonnes de sa liste sont remplies. */
export type Entry = { id: string; name: string; notes: string; sort: number; dead?: boolean } & Partial<Record<Col, string>>;
export type EntryValues = Partial<Record<Col, string>> & { notes?: string; dead?: boolean };
export type Lists = Record<ListKind, Entry[]>;

export type Repertoire = {
  lists: Lists;
  players: PlayerChar[];
  /** Scripts SQL pas encore lancés dans Supabase. */
  missing: boolean; // « scénario en jeu »
  missingCols: boolean; // « PNJ tableau »
  missingThings: boolean; // « objets et lieux »
};

type ColDef = { k: Col; n: string; tag?: boolean; long?: boolean; suggest?: string[] };
type ListDef = { title: string; one: string; fresh: string; icon: string; notesHint: string; cols: ColDef[] };

const COUNTRIES = ["Awtara", "Isod", "Jamila", "Kauh", "Kibba", "Neutre", "Ost"];

export const LISTS: Record<ListKind, ListDef> = {
  perso: {
    title: "Personnages",
    one: "personnage",
    fresh: "Nouveau",
    icon: "i-users",
    notesHint: "Notes : apparence, voix, ce qu'il sait…",
    cols: [
      { k: "domain", n: "Domaine", tag: true, suggest: ["Commerce", "Guerre", "Guilde", "Magie", "Paysan", "Politique"] },
      { k: "country", n: "Pays", tag: true, suggest: COUNTRIES },
      { k: "name", n: "Nom" },
      { k: "firstname", n: "Prénom" },
      { k: "role", n: "Description", long: true },
      { k: "grp", n: "Groupe", tag: true },
      { k: "state", n: "État", tag: true, suggest: ["Connue", "Inconnue"] },
    ],
  },
  objet: {
    title: "Objets",
    one: "objet",
    fresh: "Nouvel",
    icon: "i-obj",
    notesHint: "Notes : pouvoirs, histoire, valeur…",
    cols: [
      { k: "category", n: "Type", tag: true, suggest: ["Arme", "Armure", "Bijou", "Clé", "Document", "Potion", "Relique"] },
      { k: "name", n: "Nom" },
      { k: "description", n: "Description", long: true },
      { k: "holder", n: "Détenteur" },
      { k: "state", n: "État", tag: true, suggest: ["Trouvé", "Caché", "Perdu", "Détruit"] },
    ],
  },
  lieu: {
    title: "Lieux",
    one: "lieu",
    fresh: "Nouveau",
    icon: "i-pin",
    notesHint: "Notes : ambiance, habitants, secrets…",
    cols: [
      { k: "category", n: "Type", tag: true, suggest: ["Auberge", "Château", "Donjon", "Forêt", "Temple", "Village", "Ville"] },
      { k: "country", n: "Pays", tag: true, suggest: COUNTRIES },
      { k: "name", n: "Nom" },
      { k: "description", n: "Description", long: true },
      { k: "state", n: "État", tag: true, suggest: ["Visité", "Inconnu", "Détruit"] },
    ],
  },
};
export const LIST_KINDS = Object.keys(LISTS) as ListKind[];

export const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

export const entryName = (e: Entry) => [e.firstname, e.name].filter((x) => x?.trim()).join(" ") || "Sans nom";

/** Recherche dans toutes les colonnes et les notes ; tous les mots doivent être présents. */
export function matches(e: Entry, kind: ListKind, q: string) {
  const hay = norm(LISTS[kind].cols.map(({ k }) => e[k] ?? "").join(" ") + " " + e.notes);
  return norm(q)
    .split(/\s+/)
    .every((w) => hay.includes(w));
}

/** Valeurs proposées à la saisie : suggestions de départ et valeurs déjà utilisées, sans doublon. */
export function knownValues(entries: Entry[], { k, suggest }: ColDef) {
  const seen = new Map<string, string>();
  [...(suggest ?? []), ...entries.map((e) => e[k] ?? "")].forEach((v) => v.trim() && !seen.has(norm(v)) && seen.set(norm(v), v.trim()));
  return [...seen.values()].sort((a, b) => a.localeCompare(b, "fr"));
}

export const tableOf = (kind: ListKind) => (kind === "perso" ? "scenario_characters" : "scenario_things");

/** Ajoute une ligne en fin de liste. */
export async function insertEntry(supabase: SupabaseClient, storyId: string, kind: ListKind, values: EntryValues, list: Entry[], missingCols: boolean) {
  const v = Object.fromEntries(Object.entries(values).map(([k, x]) => [k, typeof x === "string" ? x.trim() : x])) as EntryValues;
  const sort = list.length ? Math.max(...list.map((x) => x.sort)) + 1 : 0;
  const row =
    kind !== "perso"
      ? { ...v, kind }
      : missingCols
        ? { name: [v.firstname, v.name].filter(Boolean).join(" "), role: v.role ?? "", notes: v.notes ?? "", dead: v.dead ?? false }
        : v;
  const { data, error } = await supabase
    .from(tableOf(kind))
    .insert({ ...row, story_id: storyId, name: row.name || "Sans nom", sort })
    .select()
    .single();
  return { entry: data as Entry | null, error };
}

/** Lit le répertoire et les personnages joueurs d'une histoire. */
export async function loadRepertoire(supabase: SupabaseClient, storyId: string): Promise<Repertoire> {
  const [npcs, npcCols, things, { data: pjs }, { data: profiles }] = await Promise.all([
    supabase.from("scenario_characters").select("*").eq("story_id", storyId).order("sort").order("created_at"),
    // Sonde : les colonnes du tableau des PNJ existent-elles ?
    supabase.from("scenario_characters").select("firstname, domain, country, grp, state").limit(1),
    supabase.from("scenario_things").select("*").eq("story_id", storyId).order("sort").order("created_at"),
    supabase.from("characters").select("*").eq("story_id", storyId).order("sort"),
    supabase.from("profiles").select("id, display_name"),
  ]);
  const chars = (pjs ?? []) as Character[];
  const { data: privs } = chars.length ? await supabase.from("character_private").select("*").in("character_id", chars.map((c) => c.id)) : { data: [] };
  const names = Object.fromEntries((profiles ?? []).map((p) => [p.id, p.display_name as string]));
  const rows = (things.data ?? []) as ScenarioThing[];
  return {
    lists: {
      perso: (npcs.data ?? []) as ScenarioCharacter[],
      objet: rows.filter((x) => x.kind === "objet"),
      lieu: rows.filter((x) => x.kind === "lieu"),
    },
    players: chars.map((c) => ({
      c,
      priv: ((privs ?? []) as CharacterPrivate[]).find((p) => p.character_id === c.id) ?? null,
      player: (c.player_id && names[c.player_id]) || "",
    })),
    missing: !!npcs.error,
    missingCols: !npcs.error && !!npcCols.error,
    missingThings: !!things.error,
  };
}
