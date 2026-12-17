/* Jeu de piste : passage de la page « La Magie » au Panthéon.
   Le lecteur s'éloigne du livre ouvert sur le bureau (la vraie page reste visible et reconnaissable),
   puis s'envole à travers les nuages ; le Panthéon prend le relais derrière un voile de lumière.
   La scène est une copie figée de la page, posée au-dessus du site : elle survit au changement de page. */

export const NUAGES = ["/tex/pantheon/nuage-1.webp", "/tex/pantheon/nuage-2.webp", "/tex/pantheon/nuage-3.webp"];

type Nav = { push: (href: string) => void; prefetch: (href: string) => void };

export function prechargerEnvol() {
  for (const src of [...NUAGES, "/tex/pantheon/mer-loin.webp", "/tex/pantheon/mer-pres.webp", "/tex/pantheon/marbre.webp"]) new Image().src = src;
}

export function envolVersPantheon(router: Nav) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return router.push("/pantheon");
  router.prefetch("/pantheon");
  // On remonte d'abord en haut de la page, pour que le livre recule en entier.
  if (scrollY > 2) {
    scrollTo({ top: 0, behavior: "smooth" });
    const t0 = performance.now();
    const attendre = () => (scrollY <= 2 || performance.now() - t0 > 900 ? envoler(router) : requestAnimationFrame(attendre));
    return void requestAnimationFrame(attendre);
  }
  envoler(router);
}

function envoler(router: Nav) {
  const win = document.querySelector<HTMLElement>(".win");
  const scr = win?.querySelector<HTMLElement>(".scr");
  const lay = scr?.querySelector<HTMLElement>(":scope > .lay");
  if (!win || !scr || !lay) return router.push("/pantheon");

  const vw = innerWidth,
    vh = innerHeight,
    W = win.clientWidth,
    sr = scr.getBoundingClientRect(),
    lr = lay.getBoundingClientRect();

  const scene = document.createElement("div");
  scene.className = "envol";
  scene.setAttribute("aria-hidden", "true");
  const cam = document.createElement("div");
  cam.className = "envol-cam";
  scene.appendChild(cam);

  // Le bureau, prolongé bien au-delà de l'écran, avec le même bois au même endroit que sur la page.
  const X = vw * 5,
    Y = vh * 5,
    tile = Math.max(1400, sr.width);
  const bois = document.createElement("div");
  bois.className = "envol-bois";
  bois.style.cssText = `left:${-X}px;top:${-Y}px;width:${vw + 2 * X}px;height:${vh + 2 * Y}px;background:
    radial-gradient(ellipse 900px 520px at ${X + sr.left + 0.18 * sr.width}px ${Y + sr.top}px,#ffb86a24,#0000 70%),
    radial-gradient(ellipse ${vw * 1.1}px ${vh * 1.1}px at ${X + vw / 2}px ${Y + vh / 2}px,#ffb86a1a,#0000 70%),
    linear-gradient(#000a,#000a),
    url(/tex/wood.jpg) ${X + sr.left + (sr.width - tile) / 2}px ${Y + sr.top}px/${tile}px auto repeat,#1a0f07`;
  cam.appendChild(bois);

  // La page de gauche du livre, que l'écran coupait : elle apparaît en reculant.
  const g = document.createElement("div");
  g.className = "envol-gauche";
  const gw = Math.min(lr.width - 46, vw * 0.9);
  g.style.cssText = `left:${lr.left + 46 - gw}px;top:${lr.top}px;width:${gw}px;height:${lr.height}px`;
  g.innerHTML = '<div class="envol-papier"><svg viewBox="0 0 60 142"><use href="#logo"/></svg></div>';
  cam.appendChild(g);

  // La vraie page, figée telle qu'on la lit.
  const copie = win.cloneNode(true) as HTMLElement;
  copie.querySelectorAll("[id]").forEach((e) => e.removeAttribute("id"));
  copie.classList.add("envol-copie");
  copie.style.cssText = `position:absolute;left:0;top:${-scrollY}px;width:${W}px;min-height:0;background:none`;
  const cs = copie.querySelector<HTMLElement>(".scr")!;
  cs.style.setProperty("background", "none", "important");
  cam.appendChild(copie);

  const lampe = document.createElement("div");
  lampe.className = "envol-lampe";
  scene.appendChild(lampe);
  const ciel = document.createElement("div");
  ciel.className = "envol-ciel";
  scene.appendChild(ciel);
  const nuages = NUAGES.concat(NUAGES).map((src, i) => {
    const n = document.createElement("img");
    n.src = src;
    n.alt = "";
    n.className = "envol-nuage";
    n.style.cssText = `left:${[-30, 35, 0, 50, -20, 25][i]}vw;width:${[110, 95, 130, 100, 140, 120][i]}vw`;
    scene.appendChild(n);
    return n;
  });
  const voile = document.createElement("div");
  voile.className = "envol-voile";
  scene.appendChild(voile);
  document.body.appendChild(scene);
  document.documentElement.classList.add("envol-en-cours");

  // La caméra recule en recentrant peu à peu le livre ouvert (pli de la reliure au milieu de l'écran).
  const ox = vw / 2,
    oy = vh / 2,
    cx = lr.left + 46,
    cy = Math.min(lr.top + lr.height / 2, lr.top + vh * 0.9);
  cam.style.transformOrigin = `${ox}px ${oy}px`;
  const vue = (s: number, f: number, y = 0, r = 0) => {
    const tx = f * (ox - ox - s * (cx - ox)),
      ty = f * (oy - oy - s * (cy - oy));
    return `translate(${tx}px,${ty + y}px) scale(${s}) rotate(${r}deg)`;
  };
  const ease = "cubic-bezier(.55,0,.3,1)";
  // 1. On s'éloigne du livre, puis 2. on s'envole : le bureau tombe sous nos pieds et se perd dans la brume.
  cam.animate(
    [
      { transform: vue(1, 0), filter: "blur(0px) brightness(1)" },
      { transform: vue(0.6, 0.45, 0, -0.5), filter: "blur(0px) brightness(1)", offset: 0.35 },
      { transform: vue(0.3, 1, 0, -1.4), filter: "blur(0px) brightness(.95)", offset: 0.62 },
      { transform: vue(0.1, 1, vh * 0.75, -3), filter: "blur(3px) brightness(1.2)" },
    ],
    { duration: 4000, easing: ease, fill: "forwards" },
  );
  lampe.animate([{ opacity: 0 }, { opacity: 1, offset: 0.4 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }], { duration: 3800, fill: "forwards" });
  ciel.animate([{ opacity: 0 }, { opacity: 0, offset: 0.5 }, { opacity: 1, offset: 0.7 }, { opacity: 1 }], { duration: 4000, fill: "forwards" });
  nuages.forEach((n, i) =>
    n.animate(
      [
        { transform: "translateY(-120vh) scale(.7)", opacity: 0 },
        { transform: "translateY(-80vh) scale(.8)", opacity: 1, offset: 0.2 },
        { transform: "translateY(130vh) scale(1.6)", opacity: 1 },
      ],
      { duration: 1700, delay: 2400 + i * 220, easing: "cubic-bezier(.4,0,.8,.6)", fill: "both" },
    ),
  );
  voile.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 700, delay: 3000, easing: "ease-in", fill: "forwards" });

  // 3. Derrière le voile, le Panthéon se charge ; le voile ne se lève qu'une fois la page prête.
  const t0 = performance.now();
  setTimeout(() => router.push("/pantheon"), 3500);
  const fin = () => {
    document.documentElement.classList.remove("envol-en-cours");
    scene.remove();
  };
  const guetter = () => {
    const pret = document.querySelector(".pt");
    if (pret && performance.now() - t0 > 3800) {
      scene.getAnimations({ subtree: true }).forEach((a) => a.pause());
      voile.style.opacity = "1";
      scene.style.background = "transparent";
      for (const el of Array.from(scene.children)) if (el !== voile) (el as HTMLElement).style.display = "none";
      voile.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 700, easing: "ease-out", fill: "forwards" }).onfinish = fin;
    } else if (performance.now() - t0 > 15000) fin();
    else requestAnimationFrame(guetter);
  };
  requestAnimationFrame(guetter);
}
