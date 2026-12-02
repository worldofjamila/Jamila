import { Denied } from "@/components/Shell";
import { NewEncPage } from "@/components/enc/NewEncPage";
import { requireMe } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Nouvelle page" };

export default async function Nouvelle() {
  const me = await requireMe();
  if (me.role !== "mj") return <Denied me={me} part="enc" msg="Seul le maître du jeu peut créer des pages." />;
  const supabase = await createClient();
  const { data: sections } = await supabase.from("enc_sections").select("id, title").order("sort").order("created_at");
  return (
    <>
      <div className="crumb">
        Encyclopédie / <b>Nouvelle page</b>
      </div>
      <NewEncPage sections={sections ?? []} />
    </>
  );
}
