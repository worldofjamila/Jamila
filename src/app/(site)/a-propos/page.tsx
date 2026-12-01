import { Shell } from "@/components/Shell";
import { About, type AboutBody } from "@/components/About";
import { requireMe } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "À propos" };

export default async function APropos() {
  const me = await requireMe();
  const supabase = await createClient();
  const { data } = await supabase.from("site_content").select("body").eq("key", "apropos").maybeSingle();
  return (
    <Shell me={me} part="apropos" side={undefined}>
      <About body={(data?.body ?? {}) as AboutBody} isMj={me.role === "mj"} />
    </Shell>
  );
}
