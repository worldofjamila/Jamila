import type { Role } from "@/lib/types";

export type PartKey = "enc" | "ecr" | "perso" | "apropos" | "compte";

export const PARTS: { k: PartKey; href: string; n: string; i: string; d: string; roles: Role[] }[] = [
  { k: "enc", href: "/encyclopedie/carte", n: "Encyclopédie", i: "i-enc", d: "Carte, frise et pages illustrées du monde.", roles: ["invite", "joueur", "mj"] },
  { k: "ecr", href: "/ecriture", n: "Écriture", i: "i-ecr", d: "Histoires, scripts en arborescence et notes.", roles: ["mj"] },
  { k: "perso", href: "/personnages", n: "Personnages", i: "i-per", d: "Fiches et carnets de notes de chaque héros.", roles: ["invite", "joueur", "mj"] },
  { k: "apropos", href: "/a-propos", n: "À propos", i: "i-apr", d: "Contact, licence et usage de l'IA.", roles: ["invite", "joueur", "mj"] },
  { k: "compte", href: "/compte/mot-de-passe", n: "Compte", i: "i-cpt", d: "Mot de passe, création et affiliation des comptes.", roles: ["invite", "joueur", "mj"] },
];

export const DEVISES: [string, string][] = [
  ["La Ryme n'est ni Humaine, ni Divine, elle est Magie", "Devise de Jamila"],
  ["Les guerres passent mais, tel l'Or, nous durons", "Devise d'Awtara"],
  ["Différents par nature mais unis par savoir", "Devise de Kauh"],
  ["Deux crocs ; une mâchoire", "Devise d'Ost"],
  ["Grandir sans rompre l'équilibre", "Devise de Kidda"],
];
export const DEV_RARE: [string, string] = ["Discret mais robuste nous grandissons sans une bulle", "Devise de ..."];
/** Jeu de piste : la signature de cette devise ouvre la première carte des Sceaux Jumeaux. */
export const DEV_JUMEAUX: [string, string] = ["Deux âmes, une seule tige", "Devise des Jumeaux"];
export const DEV_SECRET: [string, string] = [
  "Je vous regarde. De là où je suis, je vous vois tous, et le jour où je pourrai venir, je vous punirai",
  "",
];

export type DeviseKind = "" | "rare" | "secret" | "jumeaux";

/** Tirage : 1/10 000 phrase secrète, 1/1 000 devise rare, 1/25 devise des Jumeaux, sinon une des 5 devises. */
export function pickDevise(r = Math.random(), r2 = Math.random()): { d: [string, string]; kind: DeviseKind } {
  if (r < 1 / 10000) return { d: DEV_SECRET, kind: "secret" };
  if (r < 1 / 10000 + 1 / 1000) return { d: DEV_RARE, kind: "rare" };
  if (r < 1 / 10000 + 1 / 1000 + 1 / 25) return { d: DEV_JUMEAUX, kind: "jumeaux" };
  return { d: DEVISES[Math.floor(r2 * DEVISES.length)], kind: "" };
}
