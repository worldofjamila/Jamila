"use client";
/* Retour visuel immédiat quand on clique sur un lien : une fine barre dorée en haut de l'écran. */
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

export function NavProgress() {
  const pathname = usePathname();
  const search = useSearchParams();
  const [active, setActive] = useState(false);
  const [seen, setSeen] = useState(pathname + "?" + search);
  const here = pathname + "?" + search;
  if (here !== seen) {
    setSeen(here);
    setActive(false);
  }

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname && url.search === location.search) return;
      setActive(true);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("navwait", active);
    if (!active) return;
    const t = setTimeout(() => setActive(false), 15000);
    return () => clearTimeout(t);
  }, [active]);

  return <div className={"navprog" + (active ? " on" : "")} aria-hidden="true" />;
}
