import { Node, mergeAttributes } from "@tiptap/core";

export const POSTIT_COLORS = ["jaune", "bleu", "rose", "vert"] as const;
export type PostitColor = (typeof POSTIT_COLORS)[number];

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    postit: {
      /** Insère un post-it (ou transforme la sélection en post-it). */
      setPostit: (color?: PostitColor) => ReturnType;
      /** Change la couleur du post-it où se trouve le curseur. */
      cyclePostitColor: () => ReturnType;
      /** Retire le post-it et garde son texte. */
      unsetPostit: () => ReturnType;
    };
  }
}

/** Post-it collé dans une page : un bloc coloré, légèrement de travers, qui contient du texte. */
export const Postit = Node.create({
  name: "postit",
  group: "block",
  content: "block+",
  defining: true,

  addAttributes() {
    return {
      color: {
        default: "jaune",
        parseHTML: (el) => el.getAttribute("data-color") || "jaune",
        renderHTML: (a) => ({ "data-color": a.color }),
      },
      side: {
        default: "droite",
        parseHTML: (el) => el.getAttribute("data-side") || "droite",
        renderHTML: (a) => ({ "data-side": a.side }),
      },
    };
  },

  parseHTML() {
    return [{ tag: "aside.pi-note" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["aside", mergeAttributes(HTMLAttributes, { class: "pi-note" }), 0];
  },

  addCommands() {
    return {
      setPostit:
        (color = "jaune") =>
        ({ commands }) =>
          commands.wrapIn(this.name, { color }),
      cyclePostitColor:
        () =>
        ({ editor, commands }) => {
          const cur = editor.getAttributes(this.name).color as PostitColor;
          const next = POSTIT_COLORS[(POSTIT_COLORS.indexOf(cur) + 1) % POSTIT_COLORS.length];
          return commands.updateAttributes(this.name, { color: next });
        },
      unsetPostit:
        () =>
        ({ commands }) =>
          commands.lift(this.name),
    };
  },
});
