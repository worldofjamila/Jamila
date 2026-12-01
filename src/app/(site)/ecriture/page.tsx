import { Denied, Shell } from "@/components/Shell";
import { StoryList } from "@/components/ecr/StoryList";
import { requireMe } from "@/lib/auth";
import { initials } from "@/lib/media";
import { ecrSide } from "@/lib/side";
import { createClient } from "@/lib/supabase/server";
import type { Story } from "@/lib/types";

export const metadata = { title: "Écriture" };

export default async function Ecriture() {
  const me = await requireMe();
  if (me.role !== "mj") return <Denied me={me} part="ecr" msg="Cette page est réservée au maître du jeu." />;
  const supabase = await createClient();
  const [{ data: stories }, { data: chars }, { data: profiles }, side] = await Promise.all([
    supabase.from("stories").select("*").order("sort").order("created_at"),
    supabase.from("characters").select("story_id, player_id"),
    supabase.from("profiles").select("id, display_name"),
    ecrSide("/ecriture"),
  ]);
  const names = Object.fromEntries((profiles ?? []).map((p) => [p.id, p.display_name]));
  const players: Record<string, string[]> = {};
  (chars ?? []).forEach((c) => {
    if (c.story_id && c.player_id && names[c.player_id]) (players[c.story_id] ??= []).push(initials(names[c.player_id]));
  });
  return (
    <Shell me={me} part="ecr" side={side}>
      <div className="crumb">
        Écriture / <b>Histoires</b>
      </div>
      <StoryList stories={((stories ?? []) as Story[]).map((s) => ({ ...s, sessions: "" }))} players={players} />
    </Shell>
  );
}
