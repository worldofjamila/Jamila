import { Main } from "@/components/frame/Frame";
import { SideNav } from "@/components/frame/SideNav";
import { requireMe } from "@/lib/auth";
import { ecrSide } from "@/lib/side";

export default async function EcrLayout({ children }: LayoutProps<"/ecriture">) {
  const me = await requireMe();
  return (
    <>
      {me.role === "mj" && <SideNav items={await ecrSide()} />}
      <Main>{children}</Main>
    </>
  );
}
