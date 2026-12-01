import Link from "next/link";
import { Icon, Logo } from "@/components/icons";
import { SignOut } from "@/components/SignOut";
import { PARTS, type PartKey } from "@/lib/parts";
import { ROLE_LABEL, initials } from "@/lib/media";
import type { Profile } from "@/lib/types";

export type SideItem =
  | { h: string }
  | { t: string; href: string; i: string; on?: boolean };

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
  const [roleLabel, roleClass] = ROLE_LABEL[me.role];
  const section = (
      <section className={`scr on${noanim ? " noanim" : ""}${extraClass ? " " + extraClass : ""}`} id={id} data-part={part} style={style}>
        <div className={`lay${side ? "" : " noside"}`}>
          <div className="hd">
            <Link className="brand" href="/accueil">
              <Logo style={{ width: 15, height: 36 }} />
              Jamila
            </Link>
            <nav className="nav" aria-label="Parties">
              {PARTS.filter((p) => p.roles.includes(me.role)).map((p) => (
                <Link key={p.k} href={p.href} className={p.k === part ? "cur" : ""}>
                  <svg>
                    <use href={`#${p.i}`} />
                  </svg>
                  <span>{p.n}</span>
                </Link>
              ))}
            </nav>
            <div className="me">
              <span className={`rb ${roleClass}`}>{roleLabel}</span>
              <div className="av uav" title={me.display_name}>
                {initials(me.display_name)}
              </div>
              <SignOut />
            </div>
          </div>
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

/** Écran « Accès réservé ». */
export function Denied({ me, part, msg }: { me: Profile; part: PartKey | "home"; msg: string }) {
  return (
    <Shell me={me} part={part}>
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
    </Shell>
  );
}
