import { Main } from "@/components/frame/Frame";
import { SideNav } from "@/components/frame/SideNav";
import { requireMe } from "@/lib/auth";
import { encSide } from "@/lib/side";

export default async function EncLayout({ children }: LayoutProps<"/encyclopedie">) {
  const me = await requireMe();
  return (
    <>
      <SideNav items={await encSide(me)} />
      <Main>{children}</Main>
    </>
  );
}
