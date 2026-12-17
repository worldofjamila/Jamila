import { Denied } from "@/components/Shell";
import { JournalView } from "@/components/compte/JournalView";
import { requireMe } from "@/lib/auth";
import { fullName } from "@/lib/media";
import { createClient } from "@/lib/supabase/server";
import type { JournalRow } from "@/lib/journal";

export const metadata = { title: "Journal des joueurs" };

const STEP = 300;

export default async function Journal(props: PageProps<"/compte/journal">) {
  const me = await requireMe();
  if (me.role !== "mj") return <Denied me={me} part="compte" msg="Le journal des joueurs est réservé au maître du jeu." />;
  const sp = await props.searchParams;
  const limit = Math.min(Math.max(parseInt(String(sp.n ?? ""), 10) || STEP, STEP), 5000);
  const supabase = await createClient();
  const [res, { data: chars }] = await Promise.all([
    supabase.from("journal").select("*").order("last_at", { ascending: false }).limit(limit + 1),
    supabase.from("characters").select("id, firstname, lastname"),
  ]);
  // Tant que le script SQL du journal n'a pas été lancé dans Supabase, la table n'existe pas.
  const missing = !!res.error;
  const rows = ((res.data ?? []) as JournalRow[]).slice(0, limit);
  const names = Object.fromEntries((chars ?? []).map((c) => [c.id, fullName(c)]));
  return (
    <>
      <div className="crumb">
        Compte / <b>Journal des joueurs</b>
      </div>
      <div className="ph">
        <div>
          <h2>Journal des joueurs</h2>
          <p>Tout ce que les joueurs changent sur leurs fiches, bourses, inventaires, notes et galeries.</p>
        </div>
      </div>
      {missing ? (
        <p className="err">
          Le journal n&apos;est pas encore installé : lancez le script <code>journal-joueurs.sql</code> dans Supabase (SQL Editor, puis Run).
        </p>
      ) : (
        <JournalView rows={rows.map((r) => ({ ...r, character_name: (r.character_id && names[r.character_id]) || r.character_name }))} more={(res.data?.length ?? 0) > limit ? limit + STEP : 0} />
      )}
    </>
  );
}
