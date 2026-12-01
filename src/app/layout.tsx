import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { SvgSprite } from "@/components/icons";
import { NavProgress } from "@/components/NavProgress";
import "./grimoire.css";
import "./site.css";

export const metadata: Metadata = {
  title: { default: "Jamila", template: "%s · Jamila" },
  description: "Le grimoire de campagne du jeu de rôle Jamila.",
};

export const viewport: Viewport = { themeColor: "#1a0f07" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700&family=Cinzel:wght@500;600;700&family=IM+Fell+English:ital@0;1&family=Caveat:wght@500;700&family=EB+Garamond:ital,wght@0,400;0,500;0,600;1,400&display=swap"
        />
      </head>
      <body>
        <SvgSprite />
        <Suspense fallback={null}>
          <NavProgress />
        </Suspense>
        {children}
      </body>
    </html>
  );
}
