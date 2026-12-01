import Image from "@tiptap/extension-image";

export const IMG_SIZES = ["25", "33", "50", "75", "100"] as const;
export const IMG_SIDES = ["centre", "gauche", "droite"] as const;
export const IMG_SIDE_LABELS: Record<string, string> = { centre: "au centre", gauche: "à gauche (texte autour)", droite: "à droite (texte autour)" };

/** Image de page : taille (en % de la largeur du texte) et position (centre, gauche ou droite avec le texte autour). */
export const PageImage = Image.extend({
  draggable: true,
  addAttributes() {
    return {
      ...this.parent?.(),
      size: {
        default: null,
        parseHTML: (el) => el.getAttribute("data-size"),
        renderHTML: (a) => (a.size ? { "data-size": a.size } : {}),
      },
      side: {
        default: null,
        parseHTML: (el) => el.getAttribute("data-side"),
        renderHTML: (a) => (a.side ? { "data-side": a.side } : {}),
      },
    };
  },
});
