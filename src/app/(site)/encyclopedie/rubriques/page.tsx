import { Denied } from "@/components/Shell";
import { Rubriques } from "@/components/enc/Rubriques";
import { requireMe } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Rubriques" };

export default async function RubriquesPage() {
  const me = await requireMe();
  if (me.role !== "mj") return <Denied me={me} part="enc" msg="Seul le maître du jeu peut gérer les rubriques." />;
  const supabase = await createClient();
  const [{ data: sections }, { data: pages }] = await Promise.all([
    supabase.from("enc_sections").select("id, title, sort").order("sort").order("created_at"),
    supabase.from("enc_pages").select("id, title, section_id").order("sort").order("title"),
  ]);
  return (
    <>
      <div className="crumb">
        Encyclopédie / <b>Rubriques</b>
      </div>
      <Rubriques sections={sections ?? []} pages={pages ?? []} />
    </>
  );
}
