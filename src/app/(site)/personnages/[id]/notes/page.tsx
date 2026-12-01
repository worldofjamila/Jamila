import { Denied, Shell } from "@/components/Shell";
import { Notes } from "@/components/perso/Notes";
import { requireMe } from "@/lib/auth";
import { loadCharacter } from "@/lib/perso";
import { persoSide } from "@/lib/side";
import type { GalleryItem } from "@/lib/types";

export const metadata = { title: "Notes" };

export default async function NotesPage(props: PageProps<"/personnages/[id]/notes">) {
  const { id } = await props.params;
  const me = await requireMe();
  const { supabase, c, isOwner, canSeePrivate, playerName } = await loadCharacter(me, id);
  if (!canSeePrivate) return <Denied me={me} part="perso" msg="Les notes sont visibles seulement par le joueur de ce personnage et le maître du jeu." />;
  const [{ data: notes }, { data: gallery }, side] = await Promise.all([
    supabase.from("character_notes").select("content").eq("character_id", id).maybeSingle(),
    supabase.from("gallery").select("*").eq("character_id", id).order("created_at"),
    persoSide(me, `/personnages/${id}/notes`),
  ]);
  return (
    <Shell me={me} part="perso" side={side}>
      <Notes c={c} content={notes?.content ?? ""} gallery={(gallery ?? []) as GalleryItem[]} canEdit={isOwner} playerName={playerName} />
    </Shell>
  );
}
