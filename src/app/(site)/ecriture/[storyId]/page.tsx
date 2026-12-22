import { notFound } from "next/navigation";
import { Denied } from "@/components/Shell";
import { ScriptEditor } from "@/components/ecr/ScriptEditor";
import { requireMe } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { loadRepertoire } from "@/lib/repertoire";
import type { ScenarioEvent, ScriptNode, Story, StoryPage } from "@/lib/types";

export const metadata = { title: "Script" };

export default async function Script(props: PageProps<"/ecriture/[storyId]">) {
  const { storyId } = await props.params;
  const me = await requireMe();
  if (me.role !== "mj") return <Denied me={me} part="ecr" msg="Cette page est réservée au maître du jeu." />;
  const supabase = await createClient();
  const [{ data: story }, { data: nodes }, { data: pages }, evs, rep] = await Promise.all([
    supabase.from("stories").select("*").eq("id", storyId).maybeSingle(),
    supabase.from("script_nodes").select("*").eq("story_id", storyId).order("sort"),
    supabase.from("story_pages").select("*").eq("story_id", storyId).order("sort"),
    supabase.from("scenario_events").select("*").eq("story_id", storyId).order("sort").order("created_at"),
    loadRepertoire(supabase, storyId),
  ]);
  if (!story) notFound();
  const scenario = {
    current: ((story as Story).current_node_id as string | null | undefined) ?? null,
    events: (evs.data ?? []) as ScenarioEvent[],
    // Tant que le script SQL « scénario en jeu » n'a pas été lancé, ces tables n'existent pas.
    rep: { ...rep, missing: !!evs.error || rep.missing },
  };
  return (
    <>
      <ScriptEditor key={story.id} story={story as Story} nodes={(nodes ?? []) as ScriptNode[]} pages={(pages ?? []) as StoryPage[]} scenario={scenario} />
    </>
  );
}
