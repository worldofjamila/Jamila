"use client";
/* Le livre ouvert, partagé par toutes les pages : il reste en place quand on change de page. */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Logo } from "@/components/icons";
import { SignOut } from "@/components/SignOut";
import { PARTS, type PartKey } from "@/lib/parts";
import { ROLE_LABEL, initials } from "@/lib/media";
import type { Profile } from "@/lib/types";

const PREFIX: [string, PartKey][] = [
  ["/encyclopedie", "enc"],
  ["/ecriture", "ecr"],
  ["/personnages", "perso"],
  ["/a-propos", "apropos"],
  ["/compte", "compte"],
];

const MAIN: PartKey[] = ["enc", "ecr", "perso"];

export function partOf(path: string): PartKey | "home" {
  return PREFIX.find(([p]) => path === p || path.startsWith(p + "/"))?.[1] ?? "home";
}

export function Frame({ me, noanim, children }: { me: Profile; noanim: boolean; children: React.ReactNode }) {
  const path = usePathname();
  const part = partOf(path);
  // Les animations d'entrée sont coupées seulement à l'arrivée depuis l'ouverture du grimoire.
  const [first] = useState(path);
  const quiet = noanim && path === first;
  const noside = part === "home" || part === "apropos" || (part === "ecr" && me.role !== "mj");
  return (
    <div className="win">
      <section className={`scr on${quiet ? " noanim" : ""}`} id={part === "home" ? "s-accueil" : undefined} data-part={part}>
        <div className={`lay${noside ? " noside" : ""}`}>
          <SiteHeader me={me} part={part} />
          {children}
        </div>
      </section>
    </div>
  );
}

/** Zone de contenu (à droite du sommaire). */
export function Main({ children }: { children: React.ReactNode }) {
  return (
    <div className="mwrap">
      <div className="main">{children}</div>
    </div>
  );
}

/** En-tête du site : marque, parties principales au centre, compte et pages secondaires à droite. */
export function SiteHeader({ me, part }: { me: Profile; part: PartKey | "home" }) {
  const [roleLabel, roleClass] = ROLE_LABEL[me.role];
  return (
    <div className="hd hd2">
      <Link className="brand" href="/accueil">
        <Logo style={{ width: 15, height: 36 }} />
        <span className="brand-t">
          <small>Le monde de</small>
          Jamila
        </span>
      </Link>
      <nav className="nav nav-main" aria-label="Parties">
        {PARTS.filter((p) => MAIN.includes(p.k) && p.roles.includes(me.role)).map((p) => (
          <Link key={p.k} href={p.href} className={p.k === part ? "cur" : ""}>
            <svg>
              <use href={`#${p.i}`} />
            </svg>
            <span>{p.n}</span>
          </Link>
        ))}
      </nav>
      <div className="hd-r">
        <div className="me">
          <span className={`rb ${roleClass}`}>{roleLabel}</span>
          <div className="av uav" title={me.display_name}>
            {initials(me.display_name)}
          </div>
          <SignOut />
        </div>
        <nav className="nav nav-sub" aria-label="Autres pages">
          {PARTS.filter((p) => !MAIN.includes(p.k) && p.roles.includes(me.role)).map((p) => (
            <Link key={p.k} href={p.href} className={p.k === part ? "cur" : ""}>
              <svg>
                <use href={`#${p.i}`} />
              </svg>
              <span>{p.n}</span>
            </Link>
          ))}
        </nav>
      </div>
    </div>
  );
}
