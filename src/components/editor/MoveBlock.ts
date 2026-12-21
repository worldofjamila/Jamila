import { Extension } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import { NodeSelection, Plugin, PluginKey, TextSelection, type Transaction } from "@tiptap/pm/state";
import type { EditorView } from "@tiptap/pm/view";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    moveBlock: {
      /**
       * Monte (-1) ou descend (+1) le bloc où se trouve le curseur.
       * Sur un titre, toute sa partie (le titre et ce qui suit jusqu'au titre suivant) se déplace avec lui.
       */
      moveBlock: (dir: -1 | 1) => ReturnType;
    };
  }
}

type Block = { node: PMNode; pos: number; end: number };

function blocks(doc: PMNode): Block[] {
  const out: Block[] = [];
  doc.forEach((node, pos) => out.push({ node, pos, end: pos + node.nodeSize }));
  return out;
}

const level = (b: Block | undefined) => (b?.node.type.name === "heading" ? (b.node.attrs.level as number) : 0);

/** Fin (exclue) de l'unité qui commence au bloc i : un bloc seul, ou un titre et toute sa partie. */
function unitEnd(bs: Block[], i: number) {
  const l = level(bs[i]);
  if (!l) return i + 1;
  let j = i + 1;
  while (j < bs.length && !(level(bs[j]) && level(bs[j]) <= l)) j++;
  return j;
}

/** Déplace les blocs [i, j) juste avant le bloc k (k = bs.length : à la fin). */
function moveUnit(tr: Transaction, bs: Block[], i: number, j: number, k: number) {
  if (k >= i && k <= j) return false;
  const from = bs[i].pos;
  const to = bs[j - 1].end;
  const at = k < bs.length ? bs[k].pos : bs[bs.length - 1].end;
  const sel = tr.selection;
  const offset = sel.from - from;
  const wasNode = sel instanceof NodeSelection;
  const content = tr.doc.slice(from, to).content;
  tr.delete(from, to);
  const start = tr.mapping.map(at, k > j ? 1 : -1);
  tr.insert(start, content);
  const p = Math.min(start + Math.max(0, offset), tr.doc.content.size);
  try {
    tr.setSelection(wasNode ? NodeSelection.create(tr.doc, p) : TextSelection.near(tr.doc.resolve(p)));
  } catch {
    tr.setSelection(TextSelection.near(tr.doc.resolve(start)));
  }
  return true;
}

function moveByStep(tr: Transaction, dir: -1 | 1) {
  const bs = blocks(tr.doc);
  if (!bs.length) return false;
  const i = tr.selection.$from.index(0);
  if (i >= bs.length) return false;
  const j = unitEnd(bs, i);
  const l = level(bs[i]);
  if (dir < 0) {
    if (i === 0) return false;
    let k = i - 1;
    if (l) {
      // On remonte jusqu'au titre précédent de même niveau (ou au-dessus du titre parent).
      k = i - 1;
      while (k > 0 && !(level(bs[k]) && level(bs[k]) <= l)) k--;
      if (level(bs[k]) && level(bs[k]) < l && k < i - 1) k++;
    }
    return moveUnit(tr, bs, i, j, k);
  }
  if (j >= bs.length) return false;
  const m = level(bs[j]);
  const nextEnd = l && m === l ? unitEnd(bs, j) : j + 1;
  return moveUnit(tr, bs, i, j, nextEnd);
}

const key = new PluginKey("moveBlock");

/** Poignée « ⠿ » qui apparaît à gauche du bloc survolé : on l'attrape pour glisser le bloc (ou le titre et sa partie) ailleurs. */
class HandleView {
  handle: HTMLElement;
  line: HTMLElement;
  index = -1;
  dragging: number | null = null;
  constructor(private view: EditorView) {
    const wrap = view.dom.parentElement!;
    wrap.classList.add("mb-wrap");
    this.handle = Object.assign(document.createElement("button"), { type: "button" });
    this.handle.className = "mb-grip";
    this.handle.draggable = true;
    this.handle.textContent = "⠿";
    this.handle.title = "Glisser pour déplacer ce bloc (un titre emporte toute sa partie)";
    this.handle.setAttribute("aria-hidden", "true");
    this.handle.tabIndex = -1;
    this.line = document.createElement("div");
    this.line.className = "mb-line";
    wrap.append(this.handle, this.line);
    this.handle.addEventListener("dragstart", this.onDragStart);
    this.handle.addEventListener("dragend", this.onDragEnd);
    this.handle.addEventListener("mousedown", (e) => e.stopPropagation());
    wrap.addEventListener("mousemove", this.onMove);
    wrap.addEventListener("mouseleave", this.hide);
    wrap.addEventListener("dragover", this.onDragOver);
    wrap.addEventListener("drop", this.onDrop);
  }

  // Le dépôt est géré ici, au niveau du cadre, pour marcher aussi dans la marge de gauche.
  onDragOver = (e: DragEvent) => {
    if (this.dragging === null) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
    this.over(e.clientY);
  };

  onDrop = (e: DragEvent) => {
    if (this.dragging === null || e.defaultPrevented) return;
    e.preventDefault();
    this.drop(e.clientY);
  };

  get wrap() {
    return this.view.dom.parentElement!;
  }

  /** Index du bloc de premier niveau sous la hauteur y (coordonnées écran), et si l'on est dans sa moitié basse. */
  blockAt(y: number): { i: number; after: boolean } | null {
    const bs = blocks(this.view.state.doc);
    let last: { i: number; after: boolean } | null = null;
    for (let i = 0; i < bs.length; i++) {
      const dom = this.view.nodeDOM(bs[i].pos) as HTMLElement | null;
      if (!dom || !(dom instanceof HTMLElement)) continue;
      const r = dom.getBoundingClientRect();
      if (y < r.top) return last && !last.after ? last : { i, after: false };
      if (y <= r.bottom) return { i, after: y > r.top + r.height / 2 };
      last = { i, after: true };
    }
    return last;
  }

  onMove = (e: MouseEvent) => {
    if (!this.view.editable || this.dragging !== null) return;
    if (e.target === this.handle) return;
    const hit = this.blockAt(e.clientY);
    if (!hit) return this.hide();
    const bs = blocks(this.view.state.doc);
    const dom = this.view.nodeDOM(bs[hit.i].pos) as HTMLElement | null;
    if (!dom) return this.hide();
    this.index = hit.i;
    const w = this.wrap.getBoundingClientRect();
    const r = dom.getBoundingClientRect();
    const lh = Math.min(r.height, 30);
    this.handle.style.top = `${r.top - w.top + lh / 2 - 11}px`;
    this.handle.classList.add("on");
  };

  hide = () => {
    if (this.dragging === null) this.handle.classList.remove("on");
  };

  onDragStart = (e: DragEvent) => {
    if (this.index < 0 || !e.dataTransfer) return;
    const bs = blocks(this.view.state.doc);
    const i = this.index;
    if (!bs[i]) return;
    const j = unitEnd(bs, i);
    this.dragging = i;
    const slice = this.view.state.doc.slice(bs[i].pos, bs[j - 1].end);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", slice.content.textBetween(0, slice.content.size, "\n"));
    const dom = this.view.nodeDOM(bs[i].pos) as HTMLElement | null;
    if (dom) e.dataTransfer.setDragImage(dom, 0, 0);
    this.view.dom.classList.add("mb-dragging");
    for (let k = i; k < j; k++) (this.view.nodeDOM(bs[k].pos) as HTMLElement | null)?.classList.add("mb-src");
  };

  onDragEnd = () => {
    this.dragging = null;
    this.line.classList.remove("on");
    this.view.dom.classList.remove("mb-dragging");
    this.view.dom.querySelectorAll(".mb-src").forEach((el) => el.classList.remove("mb-src"));
    this.handle.classList.remove("on");
  };

  /** Pendant le glisser : trait doré à l'endroit où le bloc sera déposé. Renvoie l'index de dépôt. */
  over(y: number) {
    const hit = this.blockAt(y);
    if (!hit) return null;
    const bs = blocks(this.view.state.doc);
    const k = hit.after ? hit.i + 1 : hit.i;
    const w = this.wrap.getBoundingClientRect();
    const ref = this.view.nodeDOM(bs[Math.min(k, bs.length - 1)].pos) as HTMLElement | null;
    if (ref) {
      const r = ref.getBoundingClientRect();
      const top = k >= bs.length ? r.bottom : r.top;
      this.line.style.top = `${top - w.top - 2}px`;
      this.line.classList.add("on");
    }
    return k;
  }

  drop(y: number) {
    const i = this.dragging;
    this.line.classList.remove("on");
    if (i === null) return false;
    const k = this.over(y);
    this.line.classList.remove("on");
    if (k === null) return true;
    const bs = blocks(this.view.state.doc);
    const j = unitEnd(bs, i);
    const tr = this.view.state.tr.setSelection(TextSelection.near(this.view.state.doc.resolve(bs[i].pos + 1)));
    if (moveUnit(tr, bs, i, j, k)) this.view.dispatch(tr.scrollIntoView());
    return true;
  }

  destroy() {
    this.handle.remove();
    this.line.remove();
    this.wrap?.removeEventListener("mousemove", this.onMove);
    this.wrap?.removeEventListener("mouseleave", this.hide);
    this.wrap?.removeEventListener("dragover", this.onDragOver);
    this.wrap?.removeEventListener("drop", this.onDrop);
  }
}

export const MoveBlock = Extension.create({
  name: "moveBlock",

  addCommands() {
    return {
      moveBlock:
        (dir) =>
        ({ tr, dispatch }) => {
          if (!dispatch) return moveByStep(this.editor.state.tr, dir);
          if (!moveByStep(tr, dir)) return false;
          tr.scrollIntoView();
          return true;
        },
    };
  },

  addKeyboardShortcuts() {
    return {
      "Alt-ArrowUp": () => this.editor.commands.moveBlock(-1),
      "Alt-ArrowDown": () => this.editor.commands.moveBlock(1),
    };
  },

  addProseMirrorPlugins() {
    let hv: HandleView | null = null;
    return [
      new Plugin({
        key,
        view: (view) => {
          hv = new HandleView(view);
          return hv;
        },
        props: {
          handleDOMEvents: {
            dragover: (_view, e) => {
              if (hv?.dragging == null) return false;
              hv.onDragOver(e);
              e.stopPropagation();
              return true;
            },
          },
          handleDrop: (_view, e) => {
            if (hv?.dragging == null) return false;
            e.preventDefault();
            return hv.drop((e as DragEvent).clientY);
          },
        },
      }),
    ];
  },
});
