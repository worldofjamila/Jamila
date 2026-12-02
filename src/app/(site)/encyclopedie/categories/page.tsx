import { Denied } from "@/components/Shell";
import { Categories } from "@/components/enc/Categories";
import { requireMe } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Catégories" };

export default async function CategoriesPage() {
  const me = await requireMe();
  if (me.role !== "mj") return <Denied me={me} part="enc" msg="Seul le maître du jeu peut gérer les catégories." />;
  const supabase = await createClient();
  const [{ data: sections }, { data: pages }] = await Promise.all([
    supabase.from("enc_sections").select("id, title, sort").order("sort").order("created_at"),
    supabase.from("enc_pages").select("id, title, section_id").order("sort").order("title"),
  ]);
  return (
    <>
      <div className="crumb">
        Encyclopédie / <b>Catégories</b>
      </div>
      <Categories sections={sections ?? []} pages={pages ?? []} />
    </>
  );
}
