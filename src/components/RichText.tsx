"use client";
import { useEditor, useEditorState, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { PageImage, IMG_SIDES, IMG_SIDE_LABELS, IMG_SIZES } from "@/components/editor/PageImage";
import { TableKit } from "@tiptap/extension-table";
import { Postit } from "@/components/editor/Postit";
import { MoveBlock } from "@/components/editor/MoveBlock";
import { FicheLink } from "@/components/editor/FicheLink";
import { RefContext } from "@/components/editor/refContext";
import { Encadre, ENCADRE_LABELS, ENCADRE_SIDES, ENCADRE_STYLES, SIDE_LABELS } from "@/components/editor/Encadre";
import TextAlign from "@tiptap/extension-text-align";
import { TextStyle, FontSize } from "@tiptap/extension-text-style";
import { useContext, useEffect, useRef, useState, useLayoutEffect } from "react";
import { Icon } from "@/components/icons";
import { mediaUrl } from "@/lib/media";
import { pickFile, uploadImage } from "@/lib/upload";

type Props = {
  value: string;
  editable?: boolean;
  /** Dossier de stockage des images insérées (ex. « public/encyclopedie »). Sans dossier : pas d'image. */
  folder?: string;
  /** Enregistrement automatique (1,2 s après la dernière frappe). */
  onSave?: (html: string) => Promise<void>;
  className?: string;
  placeholder?: string;
  toolbarExtra?: React.ReactNode;
  /** Permet de réorganiser le texte : poignée ⠿ pour glisser un bloc, boutons ↑ ↓ (et Alt + flèches). */
  movable?: boolean;
};

export function RichText({ value, editable = false, folder, onSave, className = "edit", placeholder, toolbarExtra, movable = false }: Props) {
  const [status, setStatus] = useState<string>(editable ? "Enregistré automatiquement" : "");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Texte en attente d'enregistrement : envoyé quand même si l'éditeur disparaît avant le délai (changement de page du carnet…).
  const pending = useRef<string | null>(null);
  const saveRef = useRef(onSave);
  useLayoutEffect(() => {
    saveRef.current = onSave;
  });

  // Liens vers les personnages, objets et lieux : seulement dans les textes d'une histoire.
  const refs = useContext(RefContext);
  const register = refs?.register;

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [3, 4] }, link: false }),
      PageImage.configure({ inline: false }),
      TableKit.configure({ table: { resizable: false, HTMLAttributes: { class: "gtable" } } }),
      Postit,
      Encadre,
      TextStyle,
      FontSize,
      TextAlign.configure({ types: ["heading", "paragraph"], alignments: ["left", "center", "right", "justify"] }),
      ...(movable ? [MoveBlock] : []),
      ...(refs ? [FicheLink] : []),
    ],
    content: value || (editable && placeholder ? `<p></p>` : value),
    editable,
    immediatelyRender: false,
    editorProps: { attributes: { class: className + " rt", "data-ph": placeholder ?? "" } },
    onUpdate: ({ editor }) => {
      if (!saveRef.current) return;
      setStatus("Modifications en cours…");
      if (timer.current) clearTimeout(timer.current);
      pending.current = editor.getHTML();
      timer.current = setTimeout(async () => {
        setStatus("Enregistrement…");
        pending.current = null;
        try {
          await saveRef.current!(editor.getHTML());
          setStatus("Enregistré");
        } catch (e) {
          setStatus("Erreur : " + (e as Error).message);
        }
      }, 1200);
    },
  });

  useEffect(() => {
    editor?.setEditable(editable, false);
  }, [editor, editable]);

  useEffect(() => (editor && editable && register ? register(editor) : undefined), [editor, editable, register]);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      if (pending.current !== null) saveRef.current?.(pending.current).catch(() => {});
    },
    [],
  );

  const ctx = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      inTable: !!e?.isActive("table"),
      inPostit: !!e?.isActive("postit"),
      side: (e?.getAttributes("postit").side as string) ?? "droite",
      inBox: !!e?.isActive("encadre"),
      boxLook: (e?.getAttributes("encadre").look as string) ?? "cadre",
      boxSide: (e?.getAttributes("encadre").side as string) ?? "large",
      align: (["center", "right", "justify"].find((a) => e?.isActive({ textAlign: a })) ?? "left") as string,
      size: (e?.getAttributes("textStyle").fontSize as string) ?? "",
      inRef: !!e?.isActive("fiche"),
      inImg: !!e?.isActive("image"),
      imgSize: (e?.getAttributes("image").size as string) ?? "",
      imgSide: (e?.getAttributes("image").side as string) ?? "centre",
    }),
  }) ?? { inTable: false, inPostit: false, side: "droite", inBox: false, boxLook: "cadre", boxSide: "large", align: "left", size: "", inRef: false, inImg: false, imgSize: "", imgSide: "centre" };

  if (!editor) return <div className={className} dangerouslySetInnerHTML={{ __html: "" }} />;

  const insertImage = async () => {
    if (!folder) return;
    const f = await pickFile();
    if (!f) return;
    setStatus("Envoi de l'image…");
    try {
      const { path } = await uploadImage(f, folder);
      editor.chain().focus().setImage({ src: mediaUrl(path), alt: f.name.replace(/\.[^.]+$/, "") }).run();
    } catch (e) {
      setStatus((e as Error).message);
    }
  };

  return (
    <>
      {editable && (
        <div className="tool" onMouseDown={(e) => (e.target as HTMLElement).closest("button") && e.preventDefault()}>
          <button type="button" title="Gras" className={editor.isActive("bold") ? "on" : ""} onClick={() => editor.chain().focus().toggleBold().run()}>
            B
          </button>
          <button type="button" title="Italique" className={editor.isActive("italic") ? "on" : ""} onClick={() => editor.chain().focus().toggleItalic().run()}>
            <i>I</i>
          </button>
          <button type="button" title="Titre" className={editor.isActive("heading") ? "on" : ""} onClick={() => editor.chain().focus().toggleHeading({ level: 4 }).run()}>
            H
          </button>
          <button type="button" title="Liste" className={editor.isActive("bulletList") ? "on" : ""} onClick={() => editor.chain().focus().toggleBulletList().run()}>
            •
          </button>
          <select
            className="tb-size"
            title="Taille du texte"
            value={SIZES.some(([v]) => v === ctx.size) ? ctx.size : ""}
            onChange={(e) => {
              const v = e.target.value;
              const ch = editor.chain().focus();
              (v ? ch.setFontSize(v) : ch.unsetFontSize()).run();
            }}
          >
            {SIZES.map(([v, l]) => (
              <option key={l} value={v}>
                {l}
              </option>
            ))}
          </select>
          <span className="sep" />
          {ALIGNS.map(([a, t]) => (
            <button key={a} type="button" title={t} aria-label={t} className={ctx.align === a ? "on" : ""} onClick={() => editor.chain().focus().setTextAlign(a).run()}>
              <AlignIcon a={a} />
            </button>
          ))}
          <span className="sep" />
          {folder && (
            <button type="button" aria-label="Insérer une image" title="Insérer une image" onClick={insertImage}>
              <Icon id="i-img" style={{ margin: "auto" }} />
            </button>
          )}
          <button type="button" title="Citation" className={editor.isActive("blockquote") ? "on" : ""} onClick={() => editor.chain().focus().toggleBlockquote().run()}>
            ❝
          </button>
          <span className="sep" />
          <button
            type="button"
            title="Insérer un tableau"
            className={ctx.inTable ? "on" : ""}
            onClick={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}
          >
            ▦
          </button>
          <button
            type="button"
            title="Insérer un post-it"
            className={ctx.inPostit ? "on" : ""}
            onClick={() => (ctx.inPostit ? editor.chain().focus().cyclePostitColor().run() : editor.chain().focus().setPostit().run())}
          >
            <span className="tb-pi" />
          </button>
          <button
            type="button"
            title="Insérer une zone de texte encadrée"
            className={ctx.inBox ? "on" : ""}
            onClick={() => !ctx.inBox && editor.chain().focus().setEncadre().run()}
          >
            <span className="tb-box" />
          </button>
          {toolbarExtra}
          {movable && (
            <>
              <span className="sep" />
              <button type="button" title="Monter ce paragraphe (sur un titre : toute sa partie) · Alt + ↑" aria-label="Monter le bloc" onClick={() => editor.chain().focus().moveBlock(-1).run()}>
                ↑
              </button>
              <button type="button" title="Descendre ce paragraphe (sur un titre : toute sa partie) · Alt + ↓" aria-label="Descendre le bloc" onClick={() => editor.chain().focus().moveBlock(1).run()}>
                ↓
              </button>
            </>
          )}
          {ctx.inTable && (
            <span className="tb-ctx">
              <span className="tb-lbl">Tableau :</span>
              <button type="button" title="Ajouter une ligne" onClick={() => editor.chain().focus().addRowAfter().run()}>
                + ligne
              </button>
              <button type="button" title="Ajouter une colonne" onClick={() => editor.chain().focus().addColumnAfter().run()}>
                + colonne
              </button>
              <button type="button" title="Supprimer la ligne" onClick={() => editor.chain().focus().deleteRow().run()}>
                − ligne
              </button>
              <button type="button" title="Supprimer la colonne" onClick={() => editor.chain().focus().deleteColumn().run()}>
                − colonne
              </button>
              <button type="button" title="Ligne d'en-tête" onClick={() => editor.chain().focus().toggleHeaderRow().run()}>
                en-tête
              </button>
              <button type="button" title="Supprimer le tableau" onClick={() => editor.chain().focus().deleteTable().run()}>
                ✕
              </button>
            </span>
          )}
          {ctx.inPostit && (
            <span className="tb-ctx">
              <span className="tb-lbl">Post-it :</span>
              <button type="button" title="Changer la couleur" onClick={() => editor.chain().focus().cyclePostitColor().run()}>
                couleur
              </button>
              <button
                type="button"
                title="Placer à gauche, à droite ou en pleine largeur"
                onClick={() => {
                  const order = ["droite", "gauche", "large"];
                  const next = order[(order.indexOf(ctx.side) + 1) % order.length];
                  editor.chain().focus().updateAttributes("postit", { side: next }).run();
                }}
              >
                {ctx.side === "large" ? "pleine largeur" : `à ${ctx.side}`}
              </button>
              <button type="button" title="Monter le post-it d'un paragraphe" onClick={() => editor.chain().focus().movePostit(-1).run()}>
                ↑
              </button>
              <button type="button" title="Descendre le post-it d'un paragraphe" onClick={() => editor.chain().focus().movePostit(1).run()}>
                ↓
              </button>
              <button type="button" title="Retirer le post-it (garde le texte)" onClick={() => editor.chain().focus().unsetPostit().run()}>
                ✕
              </button>
            </span>
          )}
          {ctx.inImg && (
            <span className="tb-ctx">
              <span className="tb-lbl">Image :</span>
              {IMG_SIZES.map((z) => (
                <button key={z} type="button" title={`Largeur ${z} %`} className={(ctx.imgSize || "100") === z ? "on" : ""} onClick={() => editor.chain().focus().updateAttributes("image", { size: z === "100" ? null : z }).run()}>
                  {z === "33" ? "⅓" : z === "25" ? "¼" : z === "50" ? "½" : z === "75" ? "¾" : "max"}
                </button>
              ))}
              <button type="button" title="Changer la position" onClick={() => editor.chain().focus().updateAttributes("image", { side: next(IMG_SIDES, ctx.imgSide) }).run()}>
                {IMG_SIDE_LABELS[ctx.imgSide] ?? ctx.imgSide}
              </button>
              <button type="button" title="Supprimer l'image" onClick={() => editor.chain().focus().deleteSelection().run()}>
                ✕
              </button>
            </span>
          )}
          {ctx.inRef && (
            <span className="tb-ctx">
              <span className="tb-lbl">Lien :</span>
              <button type="button" title="Retirer le lien vers la fiche (garde le texte)" onClick={() => editor.chain().focus().unsetFiche().run()}>
                retirer
              </button>
            </span>
          )}
          {ctx.inBox && (
            <span className="tb-ctx">
              <span className="tb-lbl">Encadré :</span>
              <button type="button" title="Changer le style" onClick={() => editor.chain().focus().updateAttributes("encadre", { look: next(ENCADRE_STYLES, ctx.boxLook) }).run()}>
                {ENCADRE_LABELS[ctx.boxLook] ?? ctx.boxLook}
              </button>
              <button type="button" title="Changer la position" onClick={() => editor.chain().focus().updateAttributes("encadre", { side: next(ENCADRE_SIDES, ctx.boxSide) }).run()}>
                {SIDE_LABELS[ctx.boxSide] ?? ctx.boxSide}
              </button>
              <button type="button" title="Retirer l'encadré (garde le texte)" onClick={() => editor.chain().focus().unsetEncadre().run()}>
                ✕
              </button>
            </span>
          )}
          <span className="small muted" style={{ marginLeft: "auto", alignSelf: "center", paddingRight: 8 }}>
            {status}
          </span>
        </div>
      )}
      <EditorContent editor={editor} />
    </>
  );
}

const SIZES: [string, string][] = [
  ["0.85em", "Petit"],
  ["", "Normal"],
  ["1.25em", "Grand"],
  ["1.6em", "Très grand"],
  ["2.2em", "Énorme"],
];

const ALIGNS: [string, string][] = [
  ["left", "Aligner à gauche"],
  ["center", "Centrer"],
  ["right", "Aligner à droite"],
  ["justify", "Justifier"],
];

function next(list: readonly string[], cur: string) {
  return list[(list.indexOf(cur) + 1) % list.length];
}

function AlignIcon({ a }: { a: string }) {
  const rows: [number, number][] =
    a === "center" ? [[2, 16], [5, 13], [2, 16], [5, 13]] : a === "right" ? [[2, 16], [7, 16], [2, 16], [7, 16]] : a === "justify" ? [[2, 16], [2, 16], [2, 16], [2, 16]] : [[2, 16], [2, 11], [2, 16], [2, 11]];
  return (
    <svg viewBox="0 0 18 18" width="16" height="16" aria-hidden="true" style={{ margin: "auto", display: "block" }}>
      {rows.map(([x1, x2], i) => (
        <line key={i} x1={x1} x2={x2} y1={3.5 + i * 3.7} y2={3.5 + i * 3.7} stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      ))}
    </svg>
  );
}
