"use client";
import { useEditor, useEditorState, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import { TableKit } from "@tiptap/extension-table";
import { Postit } from "@/components/editor/Postit";
import { useEffect, useRef, useState, useLayoutEffect } from "react";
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
};

export function RichText({ value, editable = false, folder, onSave, className = "edit", placeholder, toolbarExtra }: Props) {
  const [status, setStatus] = useState<string>(editable ? "Enregistré automatiquement" : "");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveRef = useRef(onSave);
  useLayoutEffect(() => {
    saveRef.current = onSave;
  });

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [3, 4] }, link: false }),
      Image.configure({ inline: false }),
      TableKit.configure({ table: { resizable: false, HTMLAttributes: { class: "gtable" } } }),
      Postit,
    ],
    content: value || (editable && placeholder ? `<p></p>` : value),
    editable,
    immediatelyRender: false,
    editorProps: { attributes: { class: className + " rt", "data-ph": placeholder ?? "" } },
    onUpdate: ({ editor }) => {
      if (!saveRef.current) return;
      setStatus("Modifications en cours…");
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(async () => {
        setStatus("Enregistrement…");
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

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const ctx = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      inTable: !!e?.isActive("table"),
      inPostit: !!e?.isActive("postit"),
      side: (e?.getAttributes("postit").side as string) ?? "droite",
    }),
  }) ?? { inTable: false, inPostit: false, side: "droite" };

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
          {toolbarExtra}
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
              <button type="button" title="Retirer le post-it (garde le texte)" onClick={() => editor.chain().focus().unsetPostit().run()}>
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
