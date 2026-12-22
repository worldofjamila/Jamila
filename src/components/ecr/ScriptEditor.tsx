"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Art } from "@/components/Art";
import { Icon } from "@/components/icons";
import { RichText } from "@/components/RichText";
import { RepertoireLayout } from "@/components/ecr/Repertoire";
import { ScenarioPlay } from "@/components/ecr/ScenarioPlay";
import { StoryForm } from "@/components/ecr/StoryForm";
import { createClient } from "@/lib/supabase/client";
import type { Repertoire } from "@/lib/repertoire";
import type { ScenarioEvent, ScriptNode, Story, StoryPage } from "@/lib/types";

type Props = {
  story: Story;
  nodes: ScriptNode[];
  pages: StoryPage[];
  scenario: { current: string | null; events: ScenarioEvent[]; rep: Repertoire };
};

export function ScriptEditor({ story, nodes: initial, pages, scenario: scInit }: Props) {
  const router = useRouter();
  const [nodes, setNodes] = useState(initial);
  const [sel, setSel] = useState<string | null>(initial.find((n) => !n.parent_id)?.id ?? null);
  const [closed, setClosed] = useState<Set<string>>(new Set());
  const [editStory, setEditStory] = useState(false);
  const [play, setPlay] = useState(false);
  const [sc, setSc] = useState(scInit);
  const [err, setErr] = useState("");
  const supabase = createClient();

  const kids = useMemo(() => {
    const m = new Map<string | null, ScriptNode[]>();
    nodes.forEach((n) => m.set(n.parent_id, [...(m.get(n.parent_id) ?? []), n]));
    m.forEach((v) => v.sort((a, b) => a.sort - b.sort));
    return m;
  }, [nodes]);
  const node = nodes.find((n) => n.id === sel);
  const depth = (n: ScriptNode | undefined): number => (n?.parent_id ? 1 + depth(nodes.find((x) => x.id === n.parent_id)) : 0);
  const rootCount = kids.get(null)?.length ?? 0;
  const sceneCount = nodes.filter((n) => n.parent_id).length;

  async function add(parent: string | null) {
    const siblings = kids.get(parent) ?? [];
    const title = parent ? "Nouvelle scène" : `Acte ${["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"][siblings.length] ?? siblings.length + 1}`;
    const { data, error } = await supabase
      .from("script_nodes")
      .insert({ story_id: story.id, parent_id: parent, title, sort: siblings.length })
      .select()
      .single();
    if (error) return setErr(error.message);
    setNodes((ns) => [...ns, data as ScriptNode]);
    if (parent) setClosed((c) => (c.delete(parent), new Set(c)));
    setSel((data as ScriptNode).id);
  }
  async function patch(id: string, v: Partial<ScriptNode>) {
    setNodes((ns) => ns.map((n) => (n.id === id ? { ...n, ...v } : n)));
    const { error } = await supabase.from("script_nodes").update(v).eq("id", id);
    if (error) throw new Error(error.message);
  }
  async function remove(id: string) {
    const n = nodes.find((x) => x.id === id);
    if (!n || !confirm(`Supprimer « ${n.title} » et tout ce qu'il contient ?`)) return;
    await supabase.from("script_nodes").delete().eq("id", id);
    const gone = new Set([id]);
    let grew = true;
    while (grew) {
      grew = false;
      nodes.forEach((x) => x.parent_id && gone.has(x.parent_id) && !gone.has(x.id) && (gone.add(x.id), (grew = true)));
    }
    setNodes((ns) => ns.filter((x) => !gone.has(x.id)));
    setSel(n.parent_id);
  }
  async function move(id: string, dir: -1 | 1) {
    const n = nodes.find((x) => x.id === id)!;
    const sib = kids.get(n.parent_id) ?? [];
    const i = sib.findIndex((x) => x.id === id),
      j = i + dir;
    if (j < 0 || j >= sib.length) return;
    const order = [...sib];
    [order[i], order[j]] = [order[j], order[i]];
    await Promise.all(order.map((x, k) => (x.sort !== k ? patch(x.id, { sort: k }) : null)));
  }

  const tree = (parent: string | null): React.ReactNode => {
    const list = kids.get(parent);
    if (!list?.length) return null;
    return (
      <ul>
        {list.map((n) => {
          const has = (kids.get(n.id)?.length ?? 0) > 0;
          return (
            <li key={n.id} className={has && closed.has(n.id) ? "closed" : ""}>
              <button className={n.id === sel ? "sel" : ""} onClick={() => setSel(n.id)}>
                {has ? (
                  <span
                    onClick={(e) => {
                      e.stopPropagation();
                      setClosed((c) => (c.has(n.id) ? c.delete(n.id) : c.add(n.id), new Set(c)));
                    }}
                  >
                    <Icon id="i-car" className="ic car" />
                  </span>
                ) : (
                  <Icon id="i-dot" className="ic" style={{ width: 14 }} />
                )}
                {n.title}
                {!n.parent_id && has && <span className="tag">{kids.get(n.id)!.length} scène{kids.get(n.id)!.length > 1 ? "s" : ""}</span>}
              </button>
              {tree(n.id)}
            </li>
          );
        })}
      </ul>
    );
  };

  const linked = pages.filter((p) => p.node_id && p.node_id === sel);

  return (
    <>
      <div className="crumb">
        Écriture / Histoires / <b>{story.title}</b> / Script
      </div>
      <div className="ph">
        <div>
          <h2>{story.title}</h2>
          <p>
            {rootCount} acte{rootCount > 1 ? "s" : ""} · {sceneCount} scène{sceneCount > 1 ? "s" : ""} · {pages.length} page{pages.length > 1 ? "s" : ""} de notes
          </p>
        </div>
        <div className="acts">
          <div className="tabs">
            <a className="on">Script</a>
            <Link href={pages[0] ? `/ecriture/${story.id}/pages/${pages[0].id}` : `/ecriture/${story.id}/pages/nouvelle`}>Notes illustrées</Link>
          </div>
          <button className="btn fx-playbtn" aria-pressed={play} onClick={() => setPlay(true)} title="Piste des événements et personnages, en plein écran">
            <Icon id="i-dice" />
            En jeu
          </button>
          <button className="btn" onClick={() => setEditStory(true)}>
            <Icon id="i-edit" />
            Histoire
          </button>
          <button className="btn p" onClick={() => add(node ? node.id : null)} disabled={!node}>
            <Icon id="i-plus" />
            Scène
          </button>
        </div>
      </div>
      {err && <p className="err">{err}</p>}
      <div className="sto">
        <div className="card tree">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "6px 8px 10px" }}>
            <h3>Script</h3>
            <button className="btn sm" onClick={() => add(null)}>
              <Icon id="i-plus" />
              Acte
            </button>
          </div>
          {tree(null) ?? <p className="small muted" style={{ padding: "0 8px" }}>Commencez par ajouter un acte.</p>}
        </div>
        <div style={{ display: "grid", gap: 20 }}>
          {node ? (
            <div className="card ed">
              <div className="meta">
                <span className="badge">{depth(node) === 0 ? "Acte" : depth(node) === 1 ? "Scène" : "Embranchement"}</span>
              </div>
              <input key={node.id} className="title-in node-title" defaultValue={node.title} aria-label="Titre" onBlur={(e) => e.target.value.trim() && e.target.value !== node.title && patch(node.id, { title: e.target.value.trim() })} />
              <div className="card" style={{ background: "#fbf6e966" }}>
                <RepertoireLayout storyId={story.id} rep={sc.rep} onLists={(f) => setSc((x) => ({ ...x, rep: { ...x.rep, lists: f(x.rep.lists) } }))}>
                  <RichText key={node.id} value={node.content} editable folder={`ecriture/${story.id}`} placeholder="Décrivez la scène, les répliques, les embranchements…" onSave={(html) => patch(node.id, { content: html })} />
                </RepertoireLayout>
              </div>
              <div className="acts">
                <button className="btn" onClick={() => add(node.id)}>
                  <Icon id="i-plus" />
                  Sous-scène
                </button>
                <button className="btn sm" onClick={() => move(node.id, -1)} aria-label="Monter">
                  ↑
                </button>
                <button className="btn sm" onClick={() => move(node.id, 1)} aria-label="Descendre">
                  ↓
                </button>
                <button className="btn g" style={{ color: "#8a1f1f", marginLeft: "auto" }} onClick={() => remove(node.id)}>
                  Supprimer
                </button>
              </div>
            </div>
          ) : (
            <div className="card ed empty-state">Sélectionnez un acte ou une scène dans l&apos;arborescence.</div>
          )}
          <div>
            <h3 style={{ margin: "0 0 10px" }}>Pages de notes liées</h3>
            <div className="thumbs">
              {linked.map((p) => (
                <Link key={p.id} href={`/ecriture/${story.id}/pages/${p.id}`} className="card">
                  <Art seed={p.id} />
                  <div className="lbl">
                    {p.title}
                    <small>{p.subtitle}</small>
                  </div>
                </Link>
              ))}
              {!linked.length && <p className="small muted">Aucune page liée à cette scène. Liez-en une depuis « Notes illustrées ».</p>}
            </div>
          </div>
        </div>
      </div>
      {play && (
        <ScenarioPlay
          story={{ ...story, current_node_id: sc.current }}
          nodes={nodes}
          events={sc.events}
          rep={sc.rep}
          onClose={({ events, current, lists, players }) => {
            setSc((x) => ({ events, current, rep: { ...x.rep, lists, players } }));
            setPlay(false);
          }}
        />
      )}
      {editStory && <StoryForm story={story} onClose={() => (setEditStory(false), router.refresh())} />}
    </>
  );
}
