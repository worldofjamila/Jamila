import Link from "next/link";
import { SiteHeader } from "@/components/frame/Frame";
import { Icon } from "@/components/icons";
import type { PartKey } from "@/lib/parts";
import type { Profile } from "@/lib/types";

export type SideItem =
  | { h: string }
  | { t: string; href: string; i: string; on?: boolean; draft?: boolean };

type Props = {
  me: Profile;
  part: PartKey | "home";
  side?: SideItem[];
  id?: string;
  children: React.ReactNode;
  noanim?: boolean;
  /** Sans le cadre .win (utilisé pour la page miniature dans le livre). */
  bare?: boolean;
  extraClass?: string;
  style?: React.CSSProperties;
};

/** Le livre ouvert : en-tête (logo, parties, profil), sommaire à gauche, contenu à droite. */
export function Shell({ me, part, side, id, children, noanim, bare, extraClass, style }: Props) {
  const section = (
      <section className={`scr on${noanim ? " noanim" : ""}${extraClass ? " " + extraClass : ""}`} id={id} data-part={part} style={style}>
        <div className={`lay${side ? "" : " noside"}`}>
          <SiteHeader me={me} part={part ?? "home"} />
          {side && (
            <nav className="side" aria-label="Sous-pages">
              {side.map((x, i) =>
                "h" in x ? (
                  <h4 key={i}>{x.h}</h4>
                ) : (
                  <Link key={i} href={x.href} className={x.on ? "on" : ""}>
                    <Icon id={x.i} />
                    {x.t}
                  </Link>
                ),
              )}
            </nav>
          )}
          <div className="mwrap">
            <div className="main">{children}</div>
          </div>
        </div>
      </section>
  );
  return bare ? section : <div className="win">{section}</div>;
}

/** Écran « Accès réservé » (affiché dans la page, l'en-tête reste en place). */
export function Denied({ msg }: { me?: Profile; part?: PartKey | "home"; msg: string }) {
  return (
    <div className="deny">
      <div className="bigi">
        <svg>
          <use href="#i-lock" />
        </svg>
      </div>
      <h3 style={{ fontSize: 22 }}>Accès réservé</h3>
      <p className="dmsg">{msg}</p>
      <Link className="btn" href="/accueil">
        Retour à l&apos;accueil
      </Link>
    </div>
  );
}
