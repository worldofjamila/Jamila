import { Denied, Shell } from "@/components/Shell";
import { Inventory } from "@/components/perso/Inventory";
import { requireMe } from "@/lib/auth";
import { loadCharacter } from "@/lib/perso";
import { persoSide } from "@/lib/side";
import type { CharacterPrivate } from "@/lib/types";

export const metadata = { title: "Inventaire" };

export default async function InventairePage(props: PageProps<"/personnages/[id]/inventaire">) {
  const { id } = await props.params;
  const me = await requireMe();
  const { supabase, c, isMj, canSeePrivate, playerName } = await loadCharacter(me, id);
  if (!canSeePrivate) return <Denied me={me} part="perso" msg="L'inventaire est visible seulement par le joueur de ce personnage et le maître du jeu." />;
  const [{ data: priv }, side] = await Promise.all([
    supabase.from("character_private").select("*").eq("character_id", id).single(),
    persoSide(me, `/personnages/${id}/inventaire`),
  ]);
  return (
    <Shell me={me} part="perso" side={side}>
      <Inventory c={c} priv={priv as CharacterPrivate} isMj={isMj} playerName={playerName} />
    </Shell>
  );
}
