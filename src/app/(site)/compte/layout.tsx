import { Main } from "@/components/frame/Frame";
import { SideNav } from "@/components/frame/SideNav";
import { requireMe } from "@/lib/auth";
import { compteSide } from "@/lib/side";

export default async function CompteLayout({ children }: LayoutProps<"/compte">) {
  const me = await requireMe();
  return (
    <>
      <SideNav items={compteSide(me)} />
      <Main>{children}</Main>
    </>
  );
}
