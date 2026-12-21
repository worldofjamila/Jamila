import { Denied } from "@/components/Shell";
import { Notes } from "@/components/perso/Notes";
import { requireMe } from "@/lib/auth";
import { fullName } from "@/lib/media";
import { loadCharacter } from "@/lib/perso";
import type { GalleryItem, NotePage } from "@/lib/types";

export const metadata = { title: "Notes" };

/** Les notes appartiennent au joueur : ce sont les mêmes pour tous ses personnages. */
export default async function NotesPage(props: PageProps<"/personnages/[id]/notes">) {
  const { id } = await props.params;
  const me = await requireMe();
  const { supabase, c, canSeePrivate, playerName } = await loadCharacter(me, id);
  if (!canSeePrivate) return <Denied me={me} part="perso" msg="Les notes sont visibles seulement par le joueur et le maître du jeu." />;
  const playerId = c.player_id;
  if (!playerId) return <Notes c={c} playerId={null} content="" pages={null} gallery={[]} canEdit={false} playerName="" others={[]} />;
  const [withPages, { data: gallery }, { data: others }] = await Promise.all([
    supabase.from("player_notes").select("content, pages").eq("player_id", playerId).maybeSingle(),
    supabase.from("gallery").select("*").eq("player_id", playerId).order("created_at"),
    supabase.from("characters").select("id, firstname, lastname").eq("player_id", playerId).neq("id", id).order("sort").order("created_at"),
  ]);
  // Sans le script SQL « carnet en pages », la colonne pages n'existe pas : on garde le carnet d'une seule page.
  const notes = withPages.error ? await supabase.from("player_notes").select("content").eq("player_id", playerId).maybeSingle() : withPages;
  const row = notes.data as { content?: string; pages?: NotePage[] } | null;
  return (
    <Notes
      c={c}
      playerId={playerId}
      content={row?.content ?? ""}
      pages={withPages.error ? null : (row?.pages ?? [])}
      gallery={(gallery ?? []) as GalleryItem[]}
      canEdit={me.id === playerId}
      playerName={playerName}
      others={(others ?? []).map((o) => ({ id: o.id, name: fullName(o) }))}
      setupMissing={!!notes.error}
    />
  );
}
