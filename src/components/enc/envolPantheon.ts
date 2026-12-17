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

  // Un livre a des pages plus hautes que larges : la page de droite (la vraie) est prolongée ou coupée en conséquence.
  const pw = lr.right - (lr.left + 46),
    H = Math.round(Math.max(pw * 1.36, vh - lr.top + 60));

  // La page de gauche, que l'écran coupait : couverte de notes et de symboles magiques.
  const g = document.createElement("div");
  g.className = "envol-gauche";
  g.style.cssText = `left:${lr.left + 46 - pw}px;top:${lr.top}px;width:${pw}px;height:${H}px`;
  g.innerHTML = `<div class="envol-papier">${notes(1000 * (H - 22) / (pw - 11))}</div>`;
  cam.appendChild(g);

  // La vraie page, figée telle qu'on la lit.
  const copie = win.cloneNode(true) as HTMLElement;
  copie.querySelectorAll("[id]").forEach((e) => e.removeAttribute("id"));
  copie.classList.add("envol-copie");
  copie.style.cssText = `position:absolute;left:0;top:${-scrollY}px;width:${W}px;min-height:0;background:none`;
  const cs = copie.querySelector<HTMLElement>(".scr")!;
  cs.style.setProperty("background", "none", "important");
  const cl = cs.querySelector<HTMLElement>(":scope > .lay")!;
  cl.style.setProperty("height", `${H}px`, "important");
  cl.style.setProperty("min-height", "0", "important");
  cl.style.setProperty("overflow", "hidden", "important");
  const bas = document.createElement("div");
  bas.className = "envol-bas";
  cl.appendChild(bas);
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
    cy = lr.top + H / 2;
  cam.style.transformOrigin = `${ox}px ${oy}px`;
  const vue = (s: number, f: number, y = 0, r = 0) => {
    const tx = f * (ox - ox - s * (cx - ox)),
      ty = f * (oy - oy - s * (cy - oy));
    return `translate(${tx}px,${ty + y}px) scale(${s}) rotate(${r}deg)`;
  };
  const ease = "cubic-bezier(.55,0,.3,1)",
    loin = Math.min(0.78 * vh / H, 0.72 * vw / (2 * pw), 0.35);
  // 1. On s'éloigne du livre, puis 2. on s'envole : le bureau tombe sous nos pieds et se perd dans la brume.
  cam.animate(
    [
      { transform: vue(1, 0), filter: "blur(0px) brightness(1)" },
      { transform: vue(Math.sqrt(loin), 0.45, 0, -0.5), filter: "blur(0px) brightness(1)", offset: 0.28 },
      { transform: vue(loin, 1, 0, -1.4), filter: "blur(0px) brightness(.95)", offset: 0.5 },
      { transform: vue(loin * 0.93, 1, 0, -1.8), filter: "blur(0px) brightness(.95)", offset: 0.68 },
      { transform: vue(loin / 3, 1, vh * 0.75, -3), filter: "blur(3px) brightness(1.2)" },
    ],
    { duration: 4800, easing: ease, fill: "forwards" },
  );
  lampe.animate([{ opacity: 0 }, { opacity: 1, offset: 0.35 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }], { duration: 4600, fill: "forwards" });
  ciel.animate([{ opacity: 0 }, { opacity: 0, offset: 0.62 }, { opacity: 1, offset: 0.8 }, { opacity: 1 }], { duration: 4800, fill: "forwards" });
  nuages.forEach((n, i) =>
    n.animate(
      [
        { transform: "translateY(-120vh) scale(.7)", opacity: 0 },
        { transform: "translateY(-80vh) scale(.8)", opacity: 1, offset: 0.2 },
        { transform: "translateY(130vh) scale(1.6)", opacity: 1 },
      ],
      { duration: 1700, delay: 3200 + i * 220, easing: "cubic-bezier(.4,0,.8,.6)", fill: "both" },
    ),
  );
  voile.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 700, delay: 3800, easing: "ease-in", fill: "forwards" });

  // 3. Derrière le voile, le Panthéon se charge ; le voile ne se lève qu'une fois la page prête.
  const t0 = performance.now();
  setTimeout(() => router.push("/pantheon"), 4300);
  const fin = () => {
    document.documentElement.classList.remove("envol-en-cours");
    scene.remove();
  };
  const guetter = () => {
    const pret = document.querySelector(".pt");
    if (pret && performance.now() - t0 > 4600) {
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

/** Page de gauche : notes d'un mage sur la magie, à l'encre, avec un cercle de sceaux élémentaires. */
function notes(R: number) {
  const cy = R * 0.4,
    tri = (x: number, y: number, r: number, bas: boolean, barre: boolean) => {
      const k = bas ? -1 : 1,
        p = `M${x} ${y - k * r}L${x + r * 0.87} ${y + k * r * 0.5}L${x - r * 0.87} ${y + k * r * 0.5}Z`;
      return `<path d="${p}"/>` + (barre ? `<path d="M${x - r * 0.62} ${y + k * r * 0.05}h${r * 1.24}"/>` : "");
    };
  const ligne = (y: number, t: string, x = 90, taille = 46, couleur = "#3b2a1a", rot = 0) =>
    `<text x="${x}" y="${y}" font-size="${taille}" fill="${couleur}" transform="rotate(${rot} ${x} ${y})">${t}</text>`;
  const graduations = Array.from({ length: 48 }, (_, i) => {
    const a = (i / 48) * Math.PI * 2,
      r1 = 268,
      r2 = i % 4 ? 280 : 292;
    return `<path d="M${500 + Math.cos(a) * r1} ${cy + Math.sin(a) * r1}L${500 + Math.cos(a) * r2} ${cy + Math.sin(a) * r2}"/>`;
  }).join("");
  return `<svg viewBox="0 0 1000 ${R}" preserveAspectRatio="none" font-family="Caveat, cursive">
  <defs><path id="envol-anneau" d="M500 ${cy - 232}a232 232 0 1 1 -0.1 0"/>
  <radialGradient id="envol-tache"><stop offset="0" stop-color="#6b4a22" stop-opacity=".22"/><stop offset=".7" stop-color="#6b4a22" stop-opacity=".12"/><stop offset="1" stop-color="#6b4a22" stop-opacity="0"/></radialGradient></defs>
  <ellipse cx="820" cy="${R * 0.84}" rx="95" ry="80" fill="url(#envol-tache)"/>
  <circle cx="820" cy="${R * 0.84}" r="84" fill="none" stroke="#6b4a22" stroke-opacity=".16" stroke-width="5"/>
  ${ligne(130, "Notes sur la Magie", 250, 78, "#2a1d12", -2)}
  <path d="M250 152c120 -12 280 8 470 -6" fill="none" stroke="#2a1d12" stroke-width="3" stroke-linecap="round"/>
  <g fill="none" stroke="#3b2a1a" stroke-width="3" stroke-opacity=".85">
    <circle cx="500" cy="${cy}" r="300"/><circle cx="500" cy="${cy}" r="262"/><circle cx="500" cy="${cy}" r="200"/>
    ${graduations}
    ${tri(500, cy, 190, false, false)}${tri(500, cy, 190, true, false)}
    <circle cx="500" cy="${cy}" r="62" stroke="#7a1d14"/><circle cx="500" cy="${cy}" r="8" fill="#7a1d14" stroke="none"/>
  </g>
  <g fill="none" stroke-width="4" stroke-linejoin="round">
    <g stroke="#8a2a14">${tri(500, cy - 120, 34, false, false)}</g>
    <g stroke="#2c4a6b">${tri(500, cy + 120, 34, true, false)}</g>
    <g stroke="#5a6b3a">${tri(380, cy, 34, true, true)}</g>
    <g stroke="#6b7f99">${tri(620, cy, 34, false, true)}</g>
  </g>
  <text font-family="Cinzel, serif" font-size="26" fill="#3b2a1a"><textPath href="#envol-anneau" textLength="1420" lengthAdjust="spacing">IGNIS · AQVA · VENTVS · TERRA · AVRA · LVX · VMBRA ·</textPath></text>
  <g fill="none" stroke="#3b2a1a" stroke-width="2.5" stroke-linecap="round">
    <path d="M830 ${cy - 250}c-40 30 -70 60 -95 110l8 -22m-8 22l-22 -6"/>
    <path d="M150 ${cy + 260}c40 -10 70 -40 100 -85l-4 22m4 -22l-21 8"/>
  </g>
  ${ligne(cy - 270, "le feu appelle l'air", 690, 40, "#8a2a14", 8)}
  ${ligne(cy + 315, "l'eau éteint, la terre retient", 60, 40, "#2c4a6b", -4)}
  ${ligne(R * 0.69, "L'aura ne ment jamais : elle trahit", 90, 46)}
  ${ligne(R * 0.69 + 58, "la magie dominante de chacun.", 90, 46)}
  ${ligne(R * 0.69 + 140, "Ne jamais puiser au-delà de soi,", 90, 46)}
  ${ligne(R * 0.69 + 198, "l'épuisement guette celui qui abuse.", 90, 46)}
  ${ligne(R * 0.69 + 280, "D'où vient-elle ? Personne ne sait…", 90, 46, "#7a1d14")}
  <path d="M370 ${R * 0.69 + 268}h170" stroke="#3b2a1a" stroke-width="3"/>
  ${ligne(R * 0.69 + 370, "cf. Les Religions ✦", 560, 42, "#2c4a6b", -3)}
  <g fill="none" stroke="#3b2a1a" stroke-width="2.5"><path d="M110 ${R * 0.93}l30 -50l30 50l-60 -32h60z"/></g>
</svg>`;
}
