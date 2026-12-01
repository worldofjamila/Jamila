import { Shell } from "@/components/Shell";
import { MapExplorer } from "@/components/enc/MapExplorer";
import { requireMe } from "@/lib/auth";
import { encSide } from "@/lib/side";
import { createClient } from "@/lib/supabase/server";
import type { MapRow } from "@/lib/types";

export const metadata = { title: "Carte" };

export default async function Carte() {
  const me = await requireMe();
  const supabase = await createClient();
  const [{ data: maps }, { data: pages }, side] = await Promise.all([
    supabase.from("maps").select("*").order("sort"),
    supabase.from("enc_pages").select("slug, title").order("title"),
    encSide(me, "/encyclopedie/carte"),
  ]);
  return (
    <Shell me={me} part="enc" side={side}>
      <div className="crumb">
        Encyclopédie / <b>Carte</b>
      </div>
      <MapExplorer initial={(maps ?? []) as MapRow[]} pages={pages ?? []} canEdit={me.role === "mj"} />
    </Shell>
  );
}
