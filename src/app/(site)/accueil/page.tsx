import { cookies } from "next/headers";
import { HomeView } from "@/components/HomeView";
import { requireMe } from "@/lib/auth";
import { loadHome } from "@/lib/home";
import { DEVISES, DEV_JUMEAUX, DEV_RARE, DEV_SECRET, pickDevise, type DeviseKind } from "@/lib/parts";

export const metadata = { title: "Accueil" };

export default async function Accueil() {
  const me = await requireMe();
  const data = await loadHome(me);
  // Arrivée depuis l'ouverture du grimoire : même devise que la page vue dans le livre, sans animations d'entrée.
  const opening = (await cookies()).get("jamila_open")?.value;
  let devise: { d: [string, string]; kind: DeviseKind } = pickDevise();
  if (opening) {
    const [kind, idx] = opening.split(":");
    devise =
      kind === "secret"
        ? { d: DEV_SECRET, kind: "secret" }
        : kind === "rare"
          ? { d: DEV_RARE, kind: "rare" }
          : kind === "jumeaux"
            ? { d: DEV_JUMEAUX, kind: "jumeaux" }
            : { d: DEVISES[+idx] ?? DEVISES[0], kind: "" };
  }
  return (
    <>
      <HomeView {...data} devise={devise.d} deviseKind={devise.kind} />
    </>
  );
}
