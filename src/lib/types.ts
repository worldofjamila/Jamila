export type Role = "invite" | "joueur" | "mj";

export type Profile = {
  id: string;
  username: string;
  display_name: string;
  role: Role;
  last_seen: string | null;
  created_at: string;
};

export type Zone = { x1: number; y1: number; x2: number; y2: number };

export type MapRow = {
  id: string;
  parent_id: string | null;
  name: string;
  motto: string;
  description: string;
  color: string;
  image: string;
  aspect: number;
  zone: Zone | null;
  page_slug: string | null;
  sort: number;
};

/** kind : "ere" (grandes périodes), "guerre" (conflits) ou "regne" (souverains). */
export type EraKind = "ere" | "guerre" | "regne";
export type Era = { id: string; name: string; start_year: number; end_year: number; color: string; kind?: EraKind };

export type EventRow = {
  id: string;
  year: number;
  year_label: string;
  /** Mois jamilien : 1 à 12, 0 = jour du renouveau, null = inconnu. */
  month: number | null;
  /** Jour du mois : 1 à 30, null = inconnu. */
  day: number | null;
  title: string;
  category: string;
  description: string;
  image: string;
  page_slug: string | null;
  highlight: boolean;
};

/** Colonne de droite : ligne libellé/valeur, titre de rubrique (h) ou texte libre (t). */
/**
 * Colonne de droite d'une page : rubriques (h), lignes libellé/valeur (k/v) et texte libre (t).
 * Les textes peuvent contenir <b>, <i>, <u> (voir lib/miniText). Une rubrique peut être
 * décalée vers le bas de « y » pixels pour s'afficher plus bas que la précédente.
 * L'élément { toc: false } masque la feuille automatique « Sur cette page ».
 */
export type InfoItem = { k: string; v: string } | { h: string; y?: number } | { t: string } | { toc: false };

export type EncPage = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  hero: string;
  content: string;
  infobox: InfoItem[];
  sort: number;
  updated_at: string;
  /** false : page non publiée (brouillon), visible seulement par le MJ. Absent tant que le script SQL n'a pas été lancé. */
  published?: boolean;
};

export type Story = {
  id: string;
  title: string;
  status: string;
  summary: string;
  cover: string;
  sort: number;
  created_at: string;
  current_node_id?: string | null; // scène en cours (mode « En jeu »)
};

export type ScriptNode = {
  id: string;
  story_id: string;
  parent_id: string | null;
  title: string;
  content: string;
  sort: number;
};

export type StoryPage = {
  id: string;
  story_id: string;
  node_id: string | null;
  title: string;
  subtitle: string;
  content: string;
  sort: number;
  updated_at: string;
};

export type ScenarioEvent = {
  id: string;
  story_id: string;
  title: string;
  detail: string;
  done: boolean;
  sort: number;
};

export type Attitude = "" | "allie" | "neutre" | "hostile";

export type ScenarioCharacter = {
  id: string;
  story_id: string;
  name: string;
  role: string;
  notes: string;
  attitude: Attitude;
  dead: boolean;
  sort: number;
  /** Colonnes du tableau des PNJ (absentes tant que le script SQL « PNJ tableau » n'a pas été lancé). */
  firstname?: string;
  domain?: string;
  country?: string;
  grp?: string;
  state?: string;
};

/** Objet ou lieu du répertoire d'une histoire. */
export type ScenarioThing = {
  id: string;
  story_id: string;
  kind: "objet" | "lieu";
  name: string;
  category: string;
  country: string;
  holder: string;
  description: string;
  state: string;
  notes: string;
  sort: number;
};

export type Aptitude = { n: string; k: "p" | "n" | "c" };

export type Character = {
  id: string;
  story_id: string | null;
  story_name: string;
  player_id: string | null;
  firstname: string;
  lastname: string;
  title: string;
  birth: string;
  sex: string;
  magic: string;
  religion: string;
  portrait: string;
  history: string;
  stats: number[];
  exp: string[];
  aptitudes: Aptitude[];
  hp_cur: number;
  hp_max: number;
  mana_cur: number;
  mana_max: number;
  maladies: string[];
  maledictions: string[];
  sort: number;
  /** Personnage mort : fiche consultable mais plus modifiable. Absent tant que le script SQL n'a pas été lancé. */
  dead?: boolean;
};

/** Objet de l'inventaire. Avec k = "poche", c'est une poche : les objets qui la suivent sont rangés dedans. */
export type InventoryItem = { n: string; q: number; d: string; k?: "poche" };

export type CharacterPrivate = {
  character_id: string;
  crystal: number;
  gold: number;
  silver: number;
  bronze: number;
  inventory: InventoryItem[];
};

/** Personnage joueur d'une histoire, avec sa bourse et le nom affiché de son joueur. */
export type PlayerChar = { c: Character; priv: CharacterPrivate | null; player: string };

/** Une page du carnet de notes d'un joueur (onglet). */
export type NotePage = { id: string; t: string; c: string };

export type GalleryItem = { id: string; character_id: string | null; player_id: string | null; path: string; caption: string; created_at: string };

/** Image de la galerie d'une histoire (maître du jeu seulement). */
export type StoryImage = { id: string; story_id: string; path: string; caption: string; created_at: string };

/** Image envoyée par le maître du jeu à un personnage ; seen_at : le joueur l'a fermée. */
export type ImageSend = { id: string; path: string; player_id: string; character_id: string | null; comment: string; created_at: string; seen_at: string | null };
