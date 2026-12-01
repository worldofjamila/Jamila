import { cookies } from "next/headers";
import { Shell } from "@/components/Shell";
import { HomeView } from "@/components/HomeView";
import { requireMe } from "@/lib/auth";
import { loadHome } from "@/lib/home";
import { DEVISES, DEV_RARE, DEV_SECRET, pickDevise } from "@/lib/parts";

export const metadata = { title: "Accueil" };

export default async function Accueil() {
  const me = await requireMe();
  const data = await loadHome(me);
  // Arrivée depuis l'ouverture du grimoire : même devise que la page vue dans le livre, sans animations d'entrée.
  const opening = (await cookies()).get("jamila_open")?.value;
  let devise = pickDevise();
  if (opening) {
    const [kind, idx] = opening.split(":");
    devise = kind === "secret" ? { d: DEV_SECRET, kind: "secret" } : kind === "rare" ? { d: DEV_RARE, kind: "rare" } : { d: DEVISES[+idx] ?? DEVISES[0], kind: "" };
  }
  return (
    <Shell me={me} part="home" id="s-accueil" noanim={!!opening}>
      <HomeView {...data} devise={devise.d} deviseKind={devise.kind} />
    </Shell>
  );
}
