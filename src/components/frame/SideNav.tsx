"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/icons";
import type { SideItem } from "@/components/Shell";

const norm = (s: string) => {
  try {
    return decodeURI(s).replace(/\/$/, "");
  } catch {
    return s;
  }
};

/** Sommaire de gauche : l'entrée de la page affichée est mise en avant. */
export function SideNav({ items }: { items: SideItem[] }) {
  const here = norm(usePathname());
  return (
    <nav className="side" aria-label="Sous-pages">
      {items.map((x, i) =>
        "h" in x ? (
          <h4 key={i}>{x.h}</h4>
        ) : (
          <Link
            key={i}
            href={x.href}
            className={(norm(x.href) === here ? "on" : "") + (x.draft ? " draft" : "")}
            title={x.draft ? "Page non publiée : visible seulement par le maître du jeu" : undefined}
          >
            <Icon id={x.i} />
            {x.t}
          </Link>
        ),
      )}
    </nav>
  );
}
