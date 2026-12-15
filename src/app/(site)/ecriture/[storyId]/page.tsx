import { notFound } from "next/navigation";
import { Denied } from "@/components/Shell";
import { ScriptEditor } from "@/components/ecr/ScriptEditor";
import { requireMe } from "@/lib/auth";
import { fullName } from "@/lib/media";
import { createClient } from "@/lib/supabase/server";
import type { Character, ScenarioCharacter, ScenarioEvent, ScriptNode, Story, StoryPage } from "@/lib/types";

export const metadata = { title: "Script" };

export default async function Script(props: PageProps<"/ecriture/[storyId]">) {
  const { storyId } = await props.params;
  const me = await requireMe();
  if (me.role !== "mj") return <Denied me={me} part="ecr" msg="Cette page est réservée au maître du jeu." />;
  const supabase = await createClient();
  const [{ data: story }, { data: nodes }, { data: pages }, evs, npcs, { data: pjs }, { data: profiles }] = await Promise.all([
    supabase.from("stories").select("*").eq("id", storyId).maybeSingle(),
    supabase.from("script_nodes").select("*").eq("story_id", storyId).order("sort"),
    supabase.from("story_pages").select("*").eq("story_id", storyId).order("sort"),
    supabase.from("scenario_events").select("*").eq("story_id", storyId).order("sort").order("created_at"),
    supabase.from("scenario_characters").select("*").eq("story_id", storyId).order("sort").order("created_at"),
    supabase.from("characters").select("*").eq("story_id", storyId).order("sort"),
    supabase.from("profiles").select("id, display_name"),
  ]);
  if (!story) notFound();
  const names = Object.fromEntries((profiles ?? []).map((p) => [p.id, p.display_name as string]));
  const scenario = {
    current: ((story as Story).current_node_id as string | null | undefined) ?? null,
    // Tant que le script SQL « scénario en jeu » n'a pas été lancé, ces tables n'existent pas.
    missing: !!(evs.error || npcs.error),
    events: (evs.data ?? []) as ScenarioEvent[],
    characters: (npcs.data ?? []) as ScenarioCharacter[],
    players: ((pjs ?? []) as Character[]).map((c) => ({
      id: c.id,
      name: fullName(c),
      player: (c.player_id && names[c.player_id]) || "",
      hp_cur: c.hp_cur,
      hp_max: c.hp_max,
      mana_cur: c.mana_cur,
      mana_max: c.mana_max,
      dead: c.dead === true,
    })),
  };
  return (
    <>
      <ScriptEditor key={story.id} story={story as Story} nodes={(nodes ?? []) as ScriptNode[]} pages={(pages ?? []) as StoryPage[]} scenario={scenario} />
    </>
  );
}
