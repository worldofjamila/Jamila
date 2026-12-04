import { Node, mergeAttributes } from "@tiptap/core";
import { TextSelection } from "@tiptap/pm/state";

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
      /** Déplace le post-it d'un bloc vers le haut (-1) ou vers le bas (+1). */
      movePostit: (dir: -1 | 1) => ReturnType;
    };
  }
}

/** Post-it collé dans une page : un bloc coloré, légèrement de travers, qui contient du texte. */
export const Postit = Node.create({
  name: "postit",
  group: "block",
  content: "block+",
  defining: true,
  draggable: true,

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

  // Dans l'éditeur, le ruban adhésif sert de poignée : on attrape le post-it par là pour le glisser ailleurs dans le texte.
  addNodeView() {
    return ({ node }) => {
      const dom = document.createElement("aside");
      dom.className = "pi-note";
      const sync = (n: typeof node) => {
        dom.setAttribute("data-color", n.attrs.color);
        dom.setAttribute("data-side", n.attrs.side);
      };
      sync(node);
      const grip = document.createElement("span");
      grip.className = "pi-grip";
      grip.contentEditable = "false";
      grip.draggable = true;
      grip.setAttribute("data-drag-handle", "");
      grip.title = "Glisser pour déplacer le post-it";
      const content = document.createElement("div");
      content.className = "pi-body";
      dom.append(grip, content);
      return {
        dom,
        contentDOM: content,
        update: (n) => {
          if (n.type.name !== this.name) return false;
          sync(n);
          return true;
        },
      };
    };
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
      movePostit:
        (dir) =>
        ({ state, tr, dispatch }) => {
          const { $from } = state.selection;
          for (let d = $from.depth; d > 0; d--) {
            if ($from.node(d).type.name !== this.name) continue;
            const node = $from.node(d);
            const parent = $from.node(d - 1);
            const idx = $from.index(d - 1);
            const target = idx + dir;
            if (target < 0 || target >= parent.childCount) return false;
            if (!dispatch) return true;
            const start = $from.before(d);
            const end = start + node.nodeSize;
            const sib = parent.child(target);
            const offset = $from.pos - start;
            if (dir === -1) {
              tr.delete(start, end).insert(start - sib.nodeSize, node);
              tr.setSelection(TextSelection.near(tr.doc.resolve(start - sib.nodeSize + offset)));
            } else {
              tr.insert(end + sib.nodeSize, node).delete(start, end);
              tr.setSelection(TextSelection.near(tr.doc.resolve(start + sib.nodeSize + offset)));
            }
            tr.scrollIntoView();
            return true;
          }
          return false;
        },
    };
  },
});
