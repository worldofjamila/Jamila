import { Shell } from "@/components/Shell";
import { CharacterList } from "@/components/perso/CharacterList";
import { requireMe } from "@/lib/auth";
import { persoSide } from "@/lib/side";
import { createClient } from "@/lib/supabase/server";
import type { Character } from "@/lib/types";

export const metadata = { title: "Personnages" };

export default async function Personnages() {
  const me = await requireMe();
  const supabase = await createClient();
  const [{ data: chars }, { data: profiles }, { data: stories }, side] = await Promise.all([
    supabase.from("characters").select("*").order("sort").order("created_at"),
    supabase.from("profiles").select("id, display_name, role"),
    me.role === "mj" ? supabase.from("stories").select("id, title").order("sort") : Promise.resolve({ data: [] }),
    persoSide(me, "/personnages"),
  ]);
  return (
    <Shell me={me} part="perso" side={side}>
      <CharacterList
        chars={(chars ?? []) as Character[]}
        names={Object.fromEntries((profiles ?? []).map((p) => [p.id, p.display_name]))}
        players={(profiles ?? []).filter((p) => p.role !== "invite")}
        stories={(stories ?? []) as { id: string; title: string }[]}
        isMj={me.role === "mj"}
        meId={me.id}
      />
    </Shell>
  );
}
