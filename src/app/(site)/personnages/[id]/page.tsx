import { Shell } from "@/components/Shell";
import { Fiche } from "@/components/perso/Fiche";
import { requireMe } from "@/lib/auth";
import { loadCharacter } from "@/lib/perso";
import { persoSide } from "@/lib/side";
import type { CharacterPrivate } from "@/lib/types";

export async function generateMetadata() {
  return { title: "Fiche de personnage" };
}

export default async function FichePage(props: PageProps<"/personnages/[id]">) {
  const { id } = await props.params;
  const me = await requireMe();
  const { supabase, c, isMj, canEdit, canSeePrivate, playerName } = await loadCharacter(me, id);
  const [{ data: priv }, { data: players }, { data: stories }, side] = await Promise.all([
    canSeePrivate ? supabase.from("character_private").select("*").eq("character_id", id).maybeSingle() : Promise.resolve({ data: null }),
    isMj ? supabase.from("profiles").select("id, display_name").neq("role", "invite").order("display_name") : Promise.resolve({ data: [] }),
    isMj ? supabase.from("stories").select("id, title").order("sort") : Promise.resolve({ data: [] }),
    persoSide(me, `/personnages/${id}`),
  ]);
  return (
    <Shell me={me} part="perso" side={side}>
      <Fiche
        key={c.id}
        character={c}
        priv={(priv as CharacterPrivate) ?? null}
        canEdit={canEdit}
        canSeePrivate={canSeePrivate}
        isMj={isMj}
        playerName={playerName}
        players={(players ?? []) as { id: string; display_name: string }[]}
        stories={(stories ?? []) as { id: string; title: string }[]}
      />
    </Shell>
  );
}
