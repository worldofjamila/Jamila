import { Denied, Shell } from "@/components/Shell";
import { NewEncPage } from "@/components/enc/NewEncPage";
import { requireMe } from "@/lib/auth";
import { encSide } from "@/lib/side";

export const metadata = { title: "Nouvelle page" };

export default async function Nouvelle() {
  const me = await requireMe();
  if (me.role !== "mj") return <Denied me={me} part="enc" msg="Seul le maître du jeu peut créer des pages." />;
  const side = await encSide(me, "/encyclopedie/nouvelle");
  return (
    <Shell me={me} part="enc" side={side}>
      <div className="crumb">
        Encyclopédie / <b>Nouvelle page</b>
      </div>
      <NewEncPage />
    </Shell>
  );
}
