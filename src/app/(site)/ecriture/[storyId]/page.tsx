import { notFound } from "next/navigation";
import { Denied } from "@/components/Shell";
import { ScriptEditor } from "@/components/ecr/ScriptEditor";
import { requireMe } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { ScriptNode, Story, StoryPage } from "@/lib/types";

export const metadata = { title: "Script" };

export default async function Script(props: PageProps<"/ecriture/[storyId]">) {
  const { storyId } = await props.params;
  const me = await requireMe();
  if (me.role !== "mj") return <Denied me={me} part="ecr" msg="Cette page est réservée au maître du jeu." />;
  const supabase = await createClient();
  const [{ data: story }, { data: nodes }, { data: pages } ] = await Promise.all([
    supabase.from("stories").select("*").eq("id", storyId).maybeSingle(),
    supabase.from("script_nodes").select("*").eq("story_id", storyId).order("sort"),
    supabase.from("story_pages").select("*").eq("story_id", storyId).order("sort"),
  ]);
  if (!story) notFound();
  return (
    <>
      <ScriptEditor key={story.id} story={story as Story} nodes={(nodes ?? []) as ScriptNode[]} pages={(pages ?? []) as StoryPage[]} />
    </>
  );
}
