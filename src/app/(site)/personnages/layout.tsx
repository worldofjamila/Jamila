import { Main } from "@/components/frame/Frame";
import { SideNav } from "@/components/frame/SideNav";
import { requireMe } from "@/lib/auth";
import { persoSide } from "@/lib/side";

export default async function PersoLayout({ children }: LayoutProps<"/personnages">) {
  const me = await requireMe();
  return (
    <>
      <SideNav items={await persoSide(me)} />
      <Main>{children}</Main>
    </>
  );
}
