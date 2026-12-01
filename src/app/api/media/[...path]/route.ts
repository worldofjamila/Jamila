import { createClient } from "@/lib/supabase/server";

/** Sert les images stockées, en respectant les droits de la personne connectée. */
export async function GET(_req: Request, ctx: RouteContext<"/api/media/[...path]">) {
  const { path } = await ctx.params;
  const supabase = await createClient();
  const { data, error } = await supabase.storage.from("media").download(path.join("/"));
  if (error || !data) return new Response("Image introuvable ou accès refusé", { status: 404 });
  return new Response(data, {
    headers: {
      "Content-Type": data.type || "application/octet-stream",
      "Cache-Control": "private, max-age=86400, immutable",
    },
  });
}
