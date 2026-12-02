"use client";
/* Page de connexion : le grimoire fermé sur le bureau. Une fois l'identifiant accepté,
   la couverture s'ouvre, la caméra plonge dans la page de garde (qui est l'accueil en miniature),
   puis le vrai accueil prend sa place. Animation reprise de la maquette validée. */
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { HomeView, type HomeData } from "@/components/HomeView";
import { Shell } from "@/components/Shell";
import { createClient } from "@/lib/supabase/client";
import { idToEmail } from "@/lib/ids";
import { DEVISES, pickDevise } from "@/lib/parts";
import type { Profile } from "@/lib/types";

const MOTES: [number, number, number][] = [
  [11, 0, 11], [48, 2, 12], [85, 4, 13], [26, 6, 14], [63, 8, 15], [4, 10, 16], [41, 12, 17],
  [78, 1, 11], [19, 3, 12], [56, 5, 13], [93, 7, 14], [34, 9, 15], [71, 11, 16], [12, 0, 17],
];
const FONTS = ['400 16px "IM Fell English"', 'italic 400 16px "IM Fell English"', "500 20px Caveat", "700 20px Caveat", "500 16px Cinzel", "600 16px Cinzel", "700 16px Cinzel", '400 16px "EB Garamond"', 'italic 400 16px "EB Garamond"', "500 16px Geist"];

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

export function LoginBook() {
  const router = useRouter();
  const [id, setId] = useState("");
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [mini, setMini] = useState<HomeData | null>(null);
  const deskRef = useRef<HTMLDivElement>(null);
  const bookRef = useRef<HTMLDivElement>(null);
  const camRef = useRef<HTMLDivElement>(null);
  const coverRef = useRef<HTMLDivElement>(null);
  const flyRef = useRef<HTMLDivElement>(null);
  const paper = useRef({ x: 0, y: 0, w: 0 });

  useEffect(() => {
    FONTS.forEach((f) => document.fonts.load(f, "Bonjour éÉ").catch(() => {}));
  }, [router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setErr("");
    setBusy(true);
    const supabase = createClient();
    const { data, error } = await supabase.auth.signInWithPassword({ email: idToEmail(id), password: pw });
    if (error || !data.user) {
      setBusy(false);
      setErr(error?.message?.includes("Invalid") ? "Identifiant ou mot de passe incorrect." : "Connexion impossible : " + (error?.message ?? ""));
      return;
    }
    supabase.rpc("touch_last_seen").then(() => {});
    // Préchargement de l'accueil seulement une fois connecté (sinon la redirection vers « / » resterait en cache)
    router.prefetch("/accueil");

    // Données de l'accueil, pour la page de garde
    const [{ data: me }, { data: profiles }, { data: postits }] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", data.user.id).maybeSingle(),
      supabase.from("profiles").select("id, display_name, role").order("display_name"),
      supabase.from("postits").select("target, body"),
    ]);
    if (!me) {
      setBusy(false);
      setErr("Ce compte n'a pas de profil. Demandez au maître du jeu de le recréer.");
      await supabase.auth.signOut();
      return;
    }
    const dv = pickDevise();
    const idx = dv.kind ? 0 : DEVISES.indexOf(dv.d);
    setOpenCookie(`${dv.kind || "n"}:${idx}`);
    const pmap: Record<string, string> = {};
    (postits ?? []).forEach((p) => (pmap[p.target] = p.body));
    const all = profiles ?? [];
    flushSync(() =>
      setMini({
        me: me as Profile,
        players: all.filter((p) => p.role === "joueur").map((p) => ({ id: p.id, display_name: p.display_name })),
        postits: pmap,
        mjName: all.find((p) => p.role === "mj")?.display_name ?? "le MJ",
        devise: dv.d,
        deviseKind: dv.kind,
      }),
    );
    await Promise.race([Promise.all(FONTS.map((f) => document.fonts.load(f, "Bonjour éÉ"))), wait(2500)]).catch(() => {});
    await frame();
    play();
  }

  function buildMini() {
    const fl = flyRef.current!,
      desk = deskRef.current!,
      m = fl.querySelector<HTMLElement>(".scr")!;
    const W = desk.clientWidth;
    m.style.cssText = `position:absolute;left:0;top:0;width:${W}px;height:2400px;display:flex;flex-direction:column;transform-origin:0 0;pointer-events:none`;
    const L = m.querySelector<HTMLElement>(".lay")!,
      cs = getComputedStyle(L, "::after"),
      pl = parseFloat(cs.left) || 0,
      pt = parseFloat(cs.top) || 0,
      pr = parseFloat(cs.right) || 0;
    const px = L.offsetLeft + pl,
      py = L.offsetTop + pt,
      pw = L.offsetWidth - pl - pr,
      k = fl.clientWidth / pw;
    paper.current = { x: px, y: py, w: pw };
    // Décor sous la ligne de flottaison : visible dans le livre, hors champ à la fin du zoom
    const fill = m.querySelector<HTMLElement>(".mini-fill");
    if (fill) {
      fill.style.marginTop = "0px";
      const top = fill.getBoundingClientRect().top - m.getBoundingClientRect().top;
      fill.style.marginTop = Math.max(0, desk.clientHeight + 70 - top) + "px";
    }
    m.style.height = py + fl.clientHeight / k + 40 + "px";
    m.style.left = -px * k + "px";
    m.style.top = -py * k + "px";
    m.style.transform = `scale(${k})`;
  }

  function openCover(c: HTMLElement) {
    const D = 2100,
      ez = "cubic-bezier(.45,.05,.35,1)",
      N = 10,
      book = c.parentElement!,
      W = c.offsetWidth,
      w = W / N;
    const bd = document.createElement("div");
    bd.className = "bend";
    let parent: HTMLElement = bd;
    const sls: HTMLElement[] = [];
    for (let i = 0; i < N; i++) {
      const sl = document.createElement("div");
      sl.className = "sl";
      sl.style.cssText = `left:${i ? w : 0}px;width:${w + 1}px`;
      const mk = (cls: string, src: Element, off: number) => {
        const st = document.createElement("div");
        st.className = cls;
        const cl = src.cloneNode(true) as HTMLElement;
        cl.querySelectorAll("[id]").forEach((e) => e.removeAttribute("id"));
        cl.querySelectorAll(".clasp").forEach((e) => e.remove());
        cl.querySelectorAll("input").forEach((e) => ((e as HTMLInputElement).tabIndex = -1));
        cl.style.cssText = `position:absolute;top:0;bottom:0;left:${-off * w}px;width:${W}px;transform:none`;
        st.appendChild(cl);
        return st;
      };
      sl.appendChild(mk("sf", c.querySelector(".front")!, i));
      sl.appendChild(mk("sb", c.querySelector(".back")!, N - 1 - i));
      parent.appendChild(sl);
      sls.push(sl);
      parent = sl;
    }
    book.appendChild(bd);
    c.style.visibility = "hidden";
    c.classList.add("open");
    sls[0].animate(
      [
        { transform: "rotateY(0deg) rotateX(0deg)" },
        { transform: "rotateY(-7deg) rotateX(.6deg)", offset: 0.1 },
        { transform: "rotateY(-5deg) rotateX(.4deg)", offset: 0.17 },
        { transform: "rotateY(-50deg) rotateX(-1.2deg)", offset: 0.45 },
        { transform: "rotateY(-132deg) rotateX(.8deg)", offset: 0.74 },
        { transform: "rotateY(-168deg) rotateX(0deg)", offset: 0.88 },
        { transform: "rotateY(-165deg)", offset: 0.95 },
        { transform: "rotateY(-166deg)" },
      ],
      { duration: D, easing: ez, fill: "forwards" },
    );
    sls.slice(1).forEach((sl, k) => {
      const f = 0.6 + 0.4 * (k / (N - 2));
      sl.animate(
        [
          { transform: "rotateY(0deg)" },
          { transform: `rotateY(${-1.2 * f}deg)`, offset: 0.1 },
          { transform: `rotateY(${2.5 * f}deg)`, offset: 0.2 },
          { transform: `rotateY(${12 * f}deg)`, offset: 0.45 },
          { transform: `rotateY(${7.5 * f}deg)`, offset: 0.74 },
          { transform: `rotateY(${-3.2 * f}deg)`, offset: 0.88 },
          { transform: `rotateY(${0.5 * f}deg)`, offset: 0.95 },
          { transform: "rotateY(-.3deg)" },
        ],
        { duration: D, easing: ez, fill: "forwards" },
      );
    });
    bd.querySelectorAll(".sf .fsh").forEach((e, k) =>
      e.animate([{ opacity: 0 }, { opacity: 0, offset: 0.15 }, { opacity: 0.12 + 0.02 * k, offset: 0.3 }, { opacity: 0.7, offset: 0.6 }, { opacity: 0.9 }], { duration: D, easing: ez, fill: "forwards" }),
    );
    bd.querySelectorAll(".sb .fsh").forEach((e) =>
      e.animate([{ opacity: 0.95 }, { opacity: 0.85, offset: 0.5 }, { opacity: 0.35, offset: 0.8 }, { opacity: 0.12 }], { duration: D, easing: ez, fill: "forwards" }),
    );
  }

  function zoomIn() {
    const b = bookRef.current!,
      desk = deskRef.current!,
      fly = flyRef.current!;
    const br = b.getBoundingClientRect(),
      fr = fly.getBoundingClientRect(),
      dr = desk.getBoundingClientRect(),
      P = paper.current.w ? paper.current : { x: 0, y: 0, w: dr.width },
      k = P.w / fr.width,
      dx = dr.left + P.x - br.left - k * (fr.left - br.left),
      dy = dr.top + P.y - br.top - k * (fr.top - br.top);
    b.style.transformOrigin = "0 0";
    b.classList.add("far", "keep");
    desk.classList.add("dof");
    const t = 11 / k,
      bb = b.querySelector<HTMLElement>(".bk-back")!;
    bb.style.cssText = `left:0;top:${-t}px;right:${-t}px;bottom:${-t}px;border-radius:0 ${10 / k}px ${10 / k}px 0;background-size:${400 / k}px!important`;
    fly.style.setProperty(
      "box-shadow",
      ([[1, "#d9c9a0"], [2, "#8f7a50"], [3, "#e6d6ad"], [4, "#9b8457"], [5, "#e2d1a6"], [6, "#8a7449"], [7, "#ddca9c"]] as [number, string][])
        .map(([x, c]) => `${x / k}px 0 0 ${c}`)
        .join(",") + `,${8 / k}px ${1 / k}px ${2 / k}px #0006`,
      "important",
    );
    fly.style.setProperty("border-radius", `0 ${3 / k}px ${3 / k}px 0`, "important");
    bb.style.left = -46 / k + "px";
    const sv = document.createElement("div");
    sv.className = "sliver";
    sv.style.cssText = `left:${-46 / k}px;width:${46 / k}px;background-size:100% 100%,${384 / k}px`;
    b.appendChild(sv);
    const D = 2150;
    sv.animate([{ opacity: 0 }, { opacity: 0, offset: 0.25 }, { opacity: 1 }], { duration: D, fill: "forwards" });
    b.querySelectorAll(".bend,.cover").forEach((x) => x.animate([{ opacity: 1 }, { opacity: 1, offset: 0.25 }, { opacity: 0 }], { duration: D, fill: "forwards" }));
    let fw = desk.querySelector<HTMLElement>(".flatwood");
    if (!fw) {
      fw = document.createElement("div");
      fw.className = "flatwood";
      desk.prepend(fw);
    }
    fw.animate([{ opacity: 0 }, { opacity: 1 }], { duration: D, easing: "ease-in-out", fill: "forwards" });
    desk.querySelector(".rays")?.animate([{ opacity: 0.45 }, { opacity: 0 }], { duration: 900, fill: "forwards" });
    b.animate(
      [
        { transform: "translate(0px,0px) scale(1) rotate(0deg)" },
        { transform: `translate(${dx * 0.3}px,${dy * 0.3}px) scale(${1 + (k - 1) * 0.28}) rotate(-1.4deg)`, offset: 0.5 },
        { transform: `translate(${dx}px,${dy}px) scale(${k}) rotate(0deg)` },
      ],
      { duration: 2150, easing: "cubic-bezier(.6,0,.2,1)", fill: "forwards" },
    );
  }

  function play() {
    const c = coverRef.current!,
      b = bookRef.current!,
      cam = camRef.current!,
      desk = deskRef.current!;
    buildMini();
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      router.replace("/accueil");
      return;
    }
    desk.closest(".win")?.classList.add("cine");
    cam.animate(
      [
        { transform: "perspective(1400px) rotateX(0deg) scale(1)" },
        { transform: "perspective(1400px) rotateX(16deg) scale(.88)", offset: 0.3 },
        { transform: "perspective(1400px) rotateX(13deg) scale(.9)", offset: 0.72 },
        { transform: "perspective(1400px) rotateX(0deg) scale(1)" },
      ],
      { duration: 3400, easing: "cubic-bezier(.45,0,.3,1)" },
    );
    b.querySelector(".clasp")?.animate(
      [
        { transform: "none", opacity: 1 },
        { transform: "translate(6px,-3px) rotate(-8deg)", opacity: 1, offset: 0.35 },
        { transform: "translate(34px,10px) rotate(28deg)", opacity: 0 },
      ],
      { duration: 650, delay: 150, easing: "cubic-bezier(.5,0,.6,1)", fill: "forwards" },
    );
    setTimeout(() => openCover(c), 650);
    setTimeout(() => {
      b.classList.add("lit");
      desk.classList.add("glow");
      desk.querySelector(".rays")?.animate(
        [
          { opacity: 0, transform: "translate(-50%,-62%) rotate(-6deg) scale(.7)" },
          { opacity: 0.95, transform: "translate(-50%,-62%) rotate(-1deg) scale(1)", offset: 0.35 },
          { opacity: 0.45, transform: "translate(-50%,-62%) rotate(4deg) scale(1.08)" },
        ],
        { duration: 2600, easing: "ease-out", fill: "forwards" },
      );
      desk.querySelector(".flare")?.animate(
        [
          { opacity: 0, transform: "scaleX(.15)" },
          { opacity: 0.95, transform: "scaleX(1)", offset: 0.3 },
          { opacity: 0, transform: "scaleX(1.3)" },
        ],
        { duration: 1500, easing: "ease-out", fill: "forwards" },
      );
    }, 1250);
    setTimeout(zoomIn, 3450);
    setTimeout(() => {
      router.replace("/accueil");
    }, 5600);
  }

  return (
    <div className="win">
      <section className="scr on" id="s-connexion">
        <div className="desk" ref={deskRef}>
          <div className="dbg" />
          <div className="key" />
          <div className="motes" aria-hidden="true">
            {MOTES.map(([l, d, du], i) => (
              <i key={i} style={{ left: `${l}%`, animationDelay: `-${d}s`, animationDuration: `${du}s` }} />
            ))}
          </div>
          <div className="cam" ref={camRef}>
            <div className="book" ref={bookRef}>
              <div className="bk-back" />
              <div className="bk-edge" />
              <div className="flyleaf" id="flyleaf" ref={flyRef}>
                {mini && (
                  <Shell me={mini.me} part="home" bare extraClass="mini">
                    <HomeView {...mini} mini />
                  </Shell>
                )}
              </div>
              <div className="gutter" />
              <div className="cover" id="cover" ref={coverRef}>
                <div className="face back">
                  <div className="fp" aria-hidden="true">
                    <svg className="fp-logo" viewBox="0 0 60 142">
                      <use href="#logo" />
                    </svg>
                    <b className="fp-t">
                      <small>Le monde de</small>
                      Jamila
                    </b>
                    <i className="fp-s">Codex</i>
                    <span className="fp-orn">❦</span>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img className="fp-map" src="/tex/world.jpg" alt="" />
                    <small className="fp-cap">Le monde connu</small>
                    <span className="fp-exl">Ex libris</span>
                    <span className="fp-name">{mini ? mini.me.display_name : "\u00a0"}</span>
                  </div>
                  <i className="fsh" />
                </div>
                <div className="face front">
                  <i className="mc tr">
                    <i />
                  </i>
                  <i className="mc br">
                    <i />
                  </i>
                  <div className="clasp">
                    <div className="strap" />
                    <div className="plate2" />
                  </div>
                  <div className="frame">
                    <i className="cn a" />
                    <i className="cn b" />
                    <i className="cn c" />
                    <i className="cn d" />
                    <svg className="emb" viewBox="0 0 60 142">
                      <use href="#logo" />
                    </svg>
                    <div className="wm">
                      <small>Le monde de</small>
                      JAMILA
                    </div>
                    <div className="sub">Codex</div>
                    <form className="plate" onSubmit={submit}>
                      <label htmlFor="lid">
                        Identifiant
                        <input id="lid" value={id} onChange={(e) => setId(e.target.value)} autoComplete="username" autoCapitalize="none" required />
                      </label>
                      <label htmlFor="lpw">
                        Mot de passe
                        <input id="lpw" type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" required />
                      </label>
                      <button className="btn p" style={{ justifyContent: "center", minHeight: 44 }} disabled={busy}>
                        {busy ? "Ouverture…" : "Ouvrir le grimoire"}
                      </button>
                      <p className="small login-msg" style={{ margin: 0, textAlign: "center" }} role={err ? "alert" : undefined}>
                        {err || "Les comptes sont créés par le maître du jeu."}
                      </p>
                    </form>
                  </div>
                  <i className="fsh" />
                </div>
              </div>
            </div>
          </div>
          <div className="rays" />
          <div className="flare" />
          <div className="grade" />
        </div>
      </section>
      <div className="lbx t" />
      <div className="lbx b" />
      <div className="flash" />
    </div>
  );
}

function setOpenCookie(v: string) {
  document.cookie = `jamila_open=${v}; path=/; max-age=20; samesite=lax`;
}
