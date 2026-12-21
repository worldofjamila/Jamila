import { notFound } from "next/navigation";
import { Denied } from "@/components/Shell";
import { ScriptEditor } from "@/components/ecr/ScriptEditor";
import { requireMe } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Character, CharacterPrivate, ScenarioCharacter, ScenarioEvent, ScriptNode, Story, StoryPage } from "@/lib/types";

export const metadata = { title: "Script" };

export default async function Script(props: PageProps<"/ecriture/[storyId]">) {
  const { storyId } = await props.params;
  const me = await requireMe();
  if (me.role !== "mj") return <Denied me={me} part="ecr" msg="Cette page est réservée au maître du jeu." />;
  const supabase = await createClient();
  const [{ data: story }, { data: nodes }, { data: pages }, evs, npcs, npcCols, { data: pjs }, { data: profiles }] = await Promise.all([
    supabase.from("stories").select("*").eq("id", storyId).maybeSingle(),
    supabase.from("script_nodes").select("*").eq("story_id", storyId).order("sort"),
    supabase.from("story_pages").select("*").eq("story_id", storyId).order("sort"),
    supabase.from("scenario_events").select("*").eq("story_id", storyId).order("sort").order("created_at"),
    supabase.from("scenario_characters").select("*").eq("story_id", storyId).order("sort").order("created_at"),
    // Sonde : les colonnes du tableau des PNJ existent-elles ?
    supabase.from("scenario_characters").select("firstname, domain, country, grp, state").limit(1),
    supabase.from("characters").select("*").eq("story_id", storyId).order("sort"),
    supabase.from("profiles").select("id, display_name"),
  ]);
  if (!story) notFound();
  const chars = (pjs ?? []) as Character[];
  const { data: privs } = chars.length ? await supabase.from("character_private").select("*").in("character_id", chars.map((c) => c.id)) : { data: [] };
  const names = Object.fromEntries((profiles ?? []).map((p) => [p.id, p.display_name as string]));
  const scenario = {
    current: ((story as Story).current_node_id as string | null | undefined) ?? null,
    // Tant que le script SQL « scénario en jeu » n'a pas été lancé, ces tables n'existent pas.
    missing: !!(evs.error || npcs.error),
    events: (evs.data ?? []) as ScenarioEvent[],
    characters: (npcs.data ?? []) as ScenarioCharacter[],
    missingCols: !evs.error && !npcs.error && !!npcCols.error,
    players: chars.map((c) => ({
      c,
      priv: ((privs ?? []) as CharacterPrivate[]).find((p) => p.character_id === c.id) ?? null,
      player: (c.player_id && names[c.player_id]) || "",
    })),
  };
  return (
    <>
      <ScriptEditor key={story.id} story={story as Story} nodes={(nodes ?? []) as ScriptNode[]} pages={(pages ?? []) as StoryPage[]} scenario={scenario} />
    </>
  );
}
