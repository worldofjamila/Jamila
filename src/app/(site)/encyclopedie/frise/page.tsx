import { Shell } from "@/components/Shell";
import { Timeline } from "@/components/enc/Timeline";
import { requireMe } from "@/lib/auth";
import { encSide } from "@/lib/side";
import { createClient } from "@/lib/supabase/server";
import type { Era, EventRow } from "@/lib/types";

export const metadata = { title: "Frise chronologique" };

export default async function Frise() {
  const me = await requireMe();
  const supabase = await createClient();
  const [{ data: eras }, { data: events }, { data: pages }, side] = await Promise.all([
    supabase.from("eras").select("*").order("start_year"),
    supabase.from("events").select("*").order("year"),
    supabase.from("enc_pages").select("slug, title").order("title"),
    encSide(me, "/encyclopedie/frise"),
  ]);
  return (
    <Shell me={me} part="enc" side={side}>
      <div className="crumb">
        Encyclopédie / <b>Frise chronologique</b>
      </div>
      <Timeline eras={(eras ?? []) as Era[]} events={(events ?? []) as EventRow[]} pages={pages ?? []} canEdit={me.role === "mj"} />
    </Shell>
  );
}
