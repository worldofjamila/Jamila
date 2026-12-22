import { Mark, mergeAttributes, type Editor } from "@tiptap/core";
import { TextSelection } from "@tiptap/pm/state";
import type { RefKind } from "@/lib/repertoire";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    fiche: {
      /** Retire le lien où se trouve le curseur (garde le texte). */
      unsetFiche: () => ReturnType;
    };
  }
}

/** Lien vers une fiche du répertoire (personnage, objet, lieu). Seul l'identifiant est enregistré : les infos affichées au survol sont toujours à jour. */
export const FicheLink = Mark.create({
  name: "fiche",
  inclusive: false,

  addAttributes() {
    return {
      kind: { default: "perso", parseHTML: (el) => el.getAttribute("data-ref"), renderHTML: (a) => ({ "data-ref": a.kind }) },
      id: { default: "", parseHTML: (el) => el.getAttribute("data-id"), renderHTML: (a) => ({ "data-id": a.id }) },
    };
  },

  parseHTML() {
    return [{ tag: "span.fx-ref[data-id]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["span", mergeAttributes(HTMLAttributes, { class: "fx-ref" }), 0];
  },

  addCommands() {
    return {
      unsetFiche:
        () =>
        ({ commands }) =>
          commands.unsetMark(this.name, { extendEmptyMarkRange: true }),
    };
  },
});

/** Texte sélectionné dans l'éditeur ("" si le curseur est seul ou sur une image). */
export function selectedText(editor: Editor) {
  const { selection, doc } = editor.state;
  return selection instanceof TextSelection && !selection.empty ? doc.textBetween(selection.from, selection.to, " ").trim() : "";
}

/** Transforme le texte sélectionné en lien, ou écrit « name » à l'endroit du curseur. */
export function linkFiche(editor: Editor, kind: RefKind, id: string, name: string) {
  const { selection, doc } = editor.state;
  if (selectedText(editor)) return editor.chain().focus().setMark("fiche", { kind, id }).setTextSelection(selection.to).run();
  const at = selection.to;
  const around = (from: number, to: number) => doc.textBetween(Math.max(0, from), Math.min(doc.content.size, to), "\n", "\n");
  const before = around(at - 1, at),
    after = around(at, at + 1);
  const content = [
    ...(before && !/[\s(«"'’\-]/.test(before) ? [{ type: "text", text: " " }] : []),
    { type: "text", text: name, marks: [{ type: "fiche", attrs: { kind, id } }] },
    ...(after && /[\s.,;:!?)»…\-]/.test(after) ? [] : [{ type: "text", text: " " }]),
  ];
  return editor.chain().focus().insertContentAt(at, content).run();
}
