import { MapExplorer } from "@/components/enc/MapExplorer";
import { requireMe } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { MapRow } from "@/lib/types";

export const metadata = { title: "Carte" };

export default async function Carte() {
  const me = await requireMe();
  const supabase = await createClient();
  const [{ data: maps }, { data: pages } ] = await Promise.all([
    supabase.from("maps").select("*").order("sort"),
    supabase.from("enc_pages").select("slug, title").order("title"),
  ]);
  return (
    <>
      <div className="crumb">
        Encyclopédie / <b>Carte</b>
      </div>
      <MapExplorer initial={(maps ?? []) as MapRow[]} pages={pages ?? []} canEdit={me.role === "mj"} />
    </>
  );
}
