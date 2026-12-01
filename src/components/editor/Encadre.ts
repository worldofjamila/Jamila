import { Node, mergeAttributes } from "@tiptap/core";

export const ENCADRE_STYLES = ["cadre", "parchemin", "encre", "vitrail"] as const;
export const ENCADRE_LABELS: Record<string, string> = { cadre: "cadre doré", parchemin: "parchemin", encre: "encre", vitrail: "bleu" };
export const ENCADRE_SIDES = ["large", "droite", "gauche", "centre"] as const;
export const SIDE_LABELS: Record<string, string> = { large: "pleine largeur", droite: "à droite", gauche: "à gauche", centre: "au centre" };

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    encadre: {
      /** Crée une zone de texte encadrée (ou y place la sélection). */
      setEncadre: () => ReturnType;
      /** Retire l'encadré et garde son texte. */
      unsetEncadre: () => ReturnType;
    };
  }
}

/** Zone de texte indépendante : un encadré stylé, placé à gauche, à droite, au centre ou en pleine largeur. */
export const Encadre = Node.create({
  name: "encadre",
  group: "block",
  content: "block+",
  defining: true,

  addAttributes() {
    return {
      look: {
        default: "cadre",
        parseHTML: (el) => el.getAttribute("data-look") || "cadre",
        renderHTML: (a) => ({ "data-look": a.look }),
      },
      side: {
        default: "large",
        parseHTML: (el) => el.getAttribute("data-side") || "large",
        renderHTML: (a) => ({ "data-side": a.side }),
      },
    };
  },

  parseHTML() {
    return [{ tag: "section.tx-box" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["section", mergeAttributes(HTMLAttributes, { class: "tx-box" }), 0];
  },

  addCommands() {
    return {
      setEncadre:
        () =>
        ({ commands }) =>
          commands.wrapIn(this.name),
      unsetEncadre:
        () =>
        ({ commands }) =>
          commands.lift(this.name),
    };
  },
});
