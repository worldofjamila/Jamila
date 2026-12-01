import { Denied, Shell } from "@/components/Shell";
import { AccountTable } from "@/components/compte/AccountTable";
import { requireMe } from "@/lib/auth";
import { fullName } from "@/lib/media";
import { compteSide } from "@/lib/side";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";

export const metadata = { title: "Gestion des comptes" };

export default async function Gestion() {
  const me = await requireMe();
  if (me.role !== "mj") return <Denied me={me} part="compte" msg="La gestion des comptes est réservée au maître du jeu." />;
  const supabase = await createClient();
  const [{ data: profiles }, { data: chars }] = await Promise.all([
    supabase.from("profiles").select("*").order("created_at"),
    supabase.from("characters").select("id, firstname, lastname, player_id").order("sort").order("created_at"),
  ]);
  return (
    <Shell me={me} part="compte" side={compteSide(me, "/compte/gestion")}>
      <AccountTable
        meId={me.id}
        accounts={(profiles ?? []) as Profile[]}
        chars={(chars ?? []).map((c) => ({ id: c.id, name: fullName(c), player_id: c.player_id as string | null }))}
      />
    </Shell>
  );
}
