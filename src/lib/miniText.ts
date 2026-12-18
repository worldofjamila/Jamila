/**
 * Petit texte mis en forme pour la colonne de droite des pages (feuilles punaisées).
 * On ne garde que le gras, l'italique, le souligné et les retours à la ligne :
 * le texte est enregistré avec les seules balises <b>, <i>, <u> et <br>, tout le reste est échappé.
 * Un texte écrit avant cette fonctionnalité (texte brut) s'affiche à l'identique.
 */

type Tag = "b" | "i" | "u";

const ALIAS: Record<string, Tag> = { b: "b", strong: "b", i: "i", em: "i", u: "u", ins: "u" };

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00a0", "#39": "'" };
const decode = (s: string) => s.replace(/&(amp|lt|gt|quot|apos|nbsp|#39);/g, (_, e: string) => ENTITIES[e]);
const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Transforme le texte enregistré en HTML sûr (balises fermées, rien d'autre que b/i/u/br). */
export function toSafeHtml(stored: string): string {
  let out = "";
  const open: Tag[] = [];
  const re = /<(\/?)(b|strong|i|em|u|ins|br)\s*\/?>/gi;
  let last = 0;
  const text = (s: string) => {
    out += escape(decode(s)).replace(/\r?\n/g, "<br>");
  };
  for (const m of stored.matchAll(re)) {
    text(stored.slice(last, m.index));
    last = m.index + m[0].length;
    const name = m[2].toLowerCase();
    if (name === "br") {
      out += "<br>";
      continue;
    }
    const tag = ALIAS[name];
    if (!m[1]) {
      open.push(tag);
      out += `<${tag}>`;
    } else {
      const at = open.lastIndexOf(tag);
      if (at < 0) continue;
      // Ferme proprement les balises ouvertes après celle-ci, puis les rouvre.
      const above = open.splice(at);
      above.reverse().forEach((t) => (out += `</${t}>`));
      above.reverse().slice(1).forEach((t) => (open.push(t), (out += `<${t}>`)));
    }
  }
  text(stored.slice(last));
  open.reverse().forEach((t) => (out += `</${t}>`));
  return out;
}

/** Vrai si le texte ne contient rien d'autre que des espaces et des balises vides. */
export function isBlank(stored: string): boolean {
  return !decode(stored.replace(/<[^>]*>/g, "")).trim();
}

/** Relit un champ modifiable (contenteditable) et le ramène au format enregistré. */
export function fromEditable(root: HTMLElement): string {
  const walk = (node: Node): string => {
    if (node.nodeType === 3) return escape((node.textContent ?? "").replace(/\u00a0/g, " "));
    if (node.nodeType !== 1) return "";
    const el = node as HTMLElement;
    const name = el.tagName.toLowerCase();
    if (name === "br") return "\n";
    let inner = Array.from(el.childNodes).map(walk).join("");
    // Certains navigateurs mettent en forme avec des <span style="…"> plutôt qu'avec des balises.
    const st = el.style;
    const wrap: Tag[] = [];
    if (ALIAS[name]) wrap.push(ALIAS[name]);
    if (st) {
      const w = st.fontWeight;
      if (w === "bold" || w === "bolder" || Number(w) >= 600) wrap.push("b");
      if (st.fontStyle === "italic") wrap.push("i");
      if ((st.textDecorationLine || st.textDecoration || "").includes("underline")) wrap.push("u");
    }
    for (const t of new Set(wrap)) inner = inner ? `<${t}>${inner}</${t}>` : "";
    // Un bloc (div, p) créé par la touche Entrée équivaut à un retour à la ligne.
    if ((name === "div" || name === "p") && el.previousSibling) inner = "\n" + inner;
    return inner;
  };
  return Array.from(root.childNodes)
    .map(walk)
    .join("")
    .replace(/\n+$/, "");
}
