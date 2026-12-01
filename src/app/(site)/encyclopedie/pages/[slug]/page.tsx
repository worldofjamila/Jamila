import { notFound } from "next/navigation";
import { Shell } from "@/components/Shell";
import { EncPageView } from "@/components/enc/EncPageView";
import { requireMe } from "@/lib/auth";
import { encSide } from "@/lib/side";
import { createClient } from "@/lib/supabase/server";
import type { EncPage } from "@/lib/types";

export default async function EncyclopediePage(props: PageProps<"/encyclopedie/pages/[slug]">) {
  const { slug } = await props.params;
  const sp = await props.searchParams;
  const me = await requireMe();
  const supabase = await createClient();
  const [{ data: page }, side] = await Promise.all([
    supabase.from("enc_pages").select("*").eq("slug", decodeURIComponent(slug)).maybeSingle(),
    encSide(me, `/encyclopedie/pages/${slug}`),
  ]);
  if (!page) notFound();
  return (
    <Shell me={me} part="enc" side={side}>
      <EncPageView key={page.id} page={page as EncPage} canEdit={me.role === "mj"} startEditing={sp.modifier === "1"} />
    </Shell>
  );
}
