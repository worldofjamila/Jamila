import { cookies } from "next/headers";
import { Frame } from "@/components/frame/Frame";
import { requireMe } from "@/lib/auth";

export default async function SiteLayout({ children }: LayoutProps<"/">) {
  const me = await requireMe();
  const opening = (await cookies()).get("jamila_open")?.value;
  return (
    <Frame me={me} noanim={!!opening}>
      {children}
    </Frame>
  );
}
