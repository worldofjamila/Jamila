import { notFound } from "next/navigation";
import { Denied } from "@/components/Shell";
import { StoryGallery } from "@/components/ecr/StoryGallery";
import { requireMe } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Story, StoryImage } from "@/lib/types";

export const metadata = { title: "Galerie" };

export default async function GaleriePage(props: PageProps<"/ecriture/[storyId]/galerie">) {
  const { storyId } = await props.params;
  const me = await requireMe();
  if (me.role !== "mj") return <Denied me={me} part="ecr" msg="Cette page est réservée au maître du jeu." />;
  const supabase = await createClient();
  const [{ data: story }, images, { data: pages }] = await Promise.all([
    supabase.from("stories").select("*").eq("id", storyId).maybeSingle(),
    supabase.from("story_images").select("*").eq("story_id", storyId).order("created_at"),
    supabase.from("story_pages").select("id").eq("story_id", storyId).order("sort").limit(1),
  ]);
  if (!story) notFound();
  return <StoryGallery key={story.id} story={story as Story} images={(images.data ?? []) as StoryImage[]} firstPage={pages?.[0]?.id} missing={!!images.error} />;
}
