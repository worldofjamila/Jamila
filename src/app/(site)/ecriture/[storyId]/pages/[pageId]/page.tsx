import { notFound } from "next/navigation";
import { Denied } from "@/components/Shell";
import { StoryPageEditor } from "@/components/ecr/StoryPageEditor";
import { requireMe } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { loadRepertoire } from "@/lib/repertoire";
import type { ScriptNode, Story, StoryPage } from "@/lib/types";

export const metadata = { title: "Notes illustrées" };

export default async function NotesPage(props: PageProps<"/ecriture/[storyId]/pages/[pageId]">) {
  const { storyId, pageId } = await props.params;
  const me = await requireMe();
  if (me.role !== "mj") return <Denied me={me} part="ecr" msg="Cette page est réservée au maître du jeu." />;
  const supabase = await createClient();
  const [{ data: story }, { data: nodes }, { data: pages }, rep] = await Promise.all([
    supabase.from("stories").select("*").eq("id", storyId).maybeSingle(),
    supabase.from("script_nodes").select("*").eq("story_id", storyId).order("sort"),
    supabase.from("story_pages").select("*").eq("story_id", storyId).order("sort"),
    loadRepertoire(supabase, storyId),
  ]);
  if (!story) notFound();
  const page = ((pages ?? []) as StoryPage[]).find((p) => p.id === pageId) ?? null;
  if (!page && pageId !== "nouvelle") notFound();
  return (
    <>
      <StoryPageEditor key={pageId} story={story as Story} pages={(pages ?? []) as StoryPage[]} page={page} nodes={(nodes ?? []) as ScriptNode[]} rep={rep} />
    </>
  );
}
