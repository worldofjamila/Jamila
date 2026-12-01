import { Denied, Shell } from "@/components/Shell";
import { CreateAccountForm } from "@/components/compte/CreateAccountForm";
import { requireMe } from "@/lib/auth";
import { fullName } from "@/lib/media";
import { compteSide } from "@/lib/side";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Création de compte" };

export default async function Creation() {
  const me = await requireMe();
  if (me.role !== "mj") return <Denied me={me} part="compte" msg="La création de compte est réservée au maître du jeu." />;
  const supabase = await createClient();
  const { data: chars } = await supabase.from("characters").select("id, firstname, lastname, player_id").order("sort").order("created_at");
  return (
    <Shell me={me} part="compte" side={compteSide(me, "/compte/creation")}>
      <div className="crumb">
        Compte / <b>Création de compte</b>
      </div>
      <div className="ph">
        <div>
          <h2>Créer un compte</h2>
          <p>Transmettez ensuite l&apos;identifiant et le mot de passe au joueur.</p>
        </div>
      </div>
      <CreateAccountForm chars={(chars ?? []).filter((c) => !c.player_id).map((c) => ({ id: c.id, name: fullName(c) }))} />
    </Shell>
  );
}
