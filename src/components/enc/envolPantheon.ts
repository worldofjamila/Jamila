/* Jeu de piste : passage de la page « La Magie » au Panthéon.
   Le lecteur s'éloigne du livre ouvert sur le bureau (la vraie page reste visible et reconnaissable),
   puis s'envole à travers les nuages ; le Panthéon prend le relais derrière un fondu au noir.
   La scène est une copie figée de la page, posée au-dessus du site : elle survit au changement de page. */

export const NUAGES = ["/tex/pantheon/nuage-1.webp", "/tex/pantheon/nuage-2.webp", "/tex/pantheon/nuage-3.webp"];

type Nav = { push: (href: string) => void; prefetch: (href: string) => void };

/* Les trois fondus au noir qui racontent le Panthéon. Le troisième est joué par la page du Panthéon. */
export const RECIT = [
  "Certains êtres ont su se démarquer…",
  "Ils ont su développer une puissance hors du commun…",
  "… ou se sont vu confier cette puissance pour une mission d’ordre divin.",
];
/** Durées d'un fondu au noir (ms) : le noir monte, la phrase s'écrit lettre après lettre et reste lisible, puis tout s'efface. */
export const NOIR = { entree: 700, texte: 3600, sortie: 900 };

/** Découpe une phrase en mots et en lettres, chacune avec son instant d'apparition (ms) : l'écriture dure environ 2 s. */
export function ecriture(texte: string, debut = 0) {
  const pas = Math.min(55, 2000 / Math.max(1, texte.replace(/\s/g, "").length));
  let n = 0;
  return texte.split(" ").map((mot) => Array.from(mot).map((c) => ({ c, t: Math.round(debut + pas * n++) })));
}

/** Écran noir portant une phrase qui s'écrit lettre après lettre, « debut » ms après la création de l'écran. */
function ecranNoir(texte: string, classe = "envol-noir", debut = NOIR.entree * 0.6) {
  const n = document.createElement("div");
  n.className = classe;
  n.setAttribute("role", "presentation");
  const p = document.createElement("p");
  p.className = "recit";
  p.setAttribute("aria-label", texte);
  p.style.animationDelay = `${debut}ms`;
  ecriture(texte, debut).forEach((mot, i) => {
    if (i) p.append(" ");
    const m = document.createElement("span");
    m.className = "recit-mot";
    for (const { c, t } of mot) {
      const l = document.createElement("span");
      l.className = "recit-lettre";
      l.textContent = c;
      l.style.animationDelay = `${t}ms`;
      m.appendChild(l);
    }
    p.appendChild(m);
  });
  n.appendChild(p);
  return n;
}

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
    const attendre = () => (scrollY <= 2 || performance.now() - t0 > 900 ? prologue(router) : requestAnimationFrame(attendre));
    return void requestAnimationFrame(attendre);
  }
  prologue(router);
}

/* 0. Premier fondu au noir, avant l'envol : le livre réapparaît ensuite et la caméra recule. */
function prologue(router: Nav) {
  document.documentElement.classList.add("envol-en-cours");
  const noir = ecranNoir(RECIT[0]);
  document.body.appendChild(noir);
  noir.animate([{ opacity: 0 }, { opacity: 1 }], { duration: NOIR.entree, easing: "ease-in", fill: "both" });
  setTimeout(() => {
    envoler(router);
    noir.animate([{ opacity: 1 }, { opacity: 0 }], { duration: NOIR.sortie, easing: "ease-out", fill: "both" }).onfinish = () => noir.remove();
  }, NOIR.entree + NOIR.texte);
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

  // Le bureau : un fond à la taille de l'écran (et non une immense plaque déplacée avec la caméra, trop lourde
  // pour la carte graphique), dont le bois répété suit le recul de la caméra. Même bois au même endroit que sur la page.
  const tile = Math.max(1400, sr.width),
    bx = sr.left + (sr.width - tile) / 2,
    by = sr.top;
  const bois = document.createElement("div");
  bois.className = "envol-bois";
  bois.style.cssText = `inset:0;background:linear-gradient(#000a,#000a),url(/tex/wood.jpg) ${bx}px ${by}px/${tile}px auto repeat,#1a0f07`;
  scene.insertBefore(bois, cam);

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
    n.style.cssText = `left:${[-25, 40, 5, 50, -15, 25][i]}vw;width:${[85, 75, 95, 80, 100, 90][i]}vw`;
    scene.appendChild(n);
    return n;
  });
  // Deuxième fondu au noir, pendant la traversée des nuages ; le Panthéon attend derrière, figé.
  const voile = ecranNoir(RECIT[1], "envol-voile", 3800 + NOIR.entree * 0.6);
  scene.appendChild(voile);
  document.body.appendChild(scene);
  document.documentElement.classList.add("envol-en-cours", "pt-attente");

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
  const etapes: [number, number, number, number, number | undefined][] = [
    [1, 0, 0, 0, undefined],
    [Math.sqrt(loin), 0.45, 0, -0.5, 0.28],
    [loin, 1, 0, -1.4, 0.5],
    [loin * 0.93, 1, 0, -1.8, 0.68],
    [loin / 3, 1, vh * 0.75, -3, undefined],
  ];
  cam.animate(
    etapes.map(([sc, f, y, r, offset]) => ({ transform: vue(sc, f, y, r), offset })),
    { duration: 4800, easing: ease, fill: "forwards" },
  );
  // Le bois du bureau recule avec la caméra (même point de fuite, même échelle).
  bois.animate(
    etapes.map(([sc, f, y, , offset]) => {
      const tx = -f * sc * (cx - ox),
        ty = -f * sc * (cy - oy) + y;
      return {
        backgroundPosition: `0 0,${ox + tx + sc * (bx - ox)}px ${oy + ty + sc * (by - oy)}px`,
        backgroundSize: `auto,${tile * sc}px auto`,
        offset,
      };
    }),
    { duration: 4800, easing: ease, fill: "forwards" },
  );
  lampe.animate([{ opacity: 0 }, { opacity: 1, offset: 0.35 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }], { duration: 4600, fill: "forwards" });
  ciel.animate([{ opacity: 0 }, { opacity: 0, offset: 0.62 }, { opacity: 1, offset: 0.8 }, { opacity: 1 }], { duration: 4800, fill: "forwards" });
  nuages.forEach((n, i) =>
    n.animate(
      [
        { transform: "translateY(-120vh) scale(.7)", opacity: 0 },
        { transform: "translateY(-80vh) scale(.8)", opacity: 1, offset: 0.2 },
        { transform: "translateY(130vh) scale(1.3)", opacity: 1 },
      ],
      { duration: 1700, delay: 3200 + i * 220, easing: "cubic-bezier(.4,0,.8,.6)", fill: "both" },
    ),
  );
  // Une fois le noir complet, tout ce qu'il cache est retiré : la carte graphique n'a plus à le peindre.
  voile.animate([{ opacity: 0 }, { opacity: 1 }], { duration: NOIR.entree, delay: 3800, easing: "ease-in", fill: "forwards" }).onfinish = () => {
    scene.style.background = "#000";
    for (const el of Array.from(scene.children))
      if (el !== voile) {
        el.getAnimations({ subtree: true }).forEach((a) => a.cancel());
        el.remove();
      }
  };

  // 3. Derrière le voile, le Panthéon se charge ; le voile ne se lève qu'une fois la page prête.
  const t0 = performance.now();
  setTimeout(() => router.push("/pantheon"), 4300);
  const fin = () => {
    document.documentElement.classList.remove("envol-en-cours", "pt-attente");
    scene.remove();
  };
  const guetter = () => {
    const pret = document.querySelector(".pt");
    if (pret && performance.now() - t0 > 3800 + NOIR.entree + NOIR.texte) {
      for (const el of Array.from(scene.children)) if (el !== voile) el.getAnimations({ subtree: true }).forEach((a) => a.cancel());
      voile.style.opacity = "1";
      // Le Panthéon reprend son cours au moment où le noir se lève.
      document.documentElement.classList.remove("pt-attente");
      scene.style.background = "transparent";
      for (const el of Array.from(scene.children)) if (el !== voile) el.remove();
      voile.animate([{ opacity: 1 }, { opacity: 0 }], { duration: NOIR.sortie, easing: "ease-out", fill: "forwards" }).onfinish = fin;
    } else if (performance.now() - t0 > 15000) fin();
    else requestAnimationFrame(guetter);
  };
  requestAnimationFrame(guetter);
}

/** Page de gauche : le brouillon d'un mage sur la magie (notes en vrac, ratures, croquis, taches). */
function notes(R: number) {
  const cy = R * 0.36,
    encre = "#3b2a1a",
    rouge = "#8a2a14",
    bleu = "#2c4a6b",
    crayon = "#6d6458";
  const tri = (x: number, y: number, r: number, bas: boolean, barre: boolean) => {
    const k = bas ? -1 : 1,
      p = `M${x} ${y - k * r}L${x + r * 0.87} ${y + k * r * 0.5}L${x - r * 0.87} ${y + k * r * 0.5}Z`;
    return `<path d="${p}"/>` + (barre ? `<path d="M${x - r * 0.62} ${y + k * r * 0.05}h${r * 1.24}"/>` : "");
  };
  const t = (x: number, y: number, texte: string, taille = 44, couleur = encre, rot = 0, extra = "") =>
    `<text x="${x}" y="${y}" font-size="${taille}" fill="${couleur}" transform="rotate(${rot} ${x} ${y})" ${extra}>${texte}</text>`;
  // Gribouillis qui rature un mot : zigzag serré
  const rature = (x: number, y: number, w: number, c = encre) => {
    let d = `M${x} ${y}`;
    for (let i = 1; i <= Math.round(w / 14); i++) d += `L${x + i * 14} ${y + (i % 2 ? -16 : 6)}`;
    return `<path d="${d}" fill="none" stroke="${c}" stroke-width="3.5" stroke-linejoin="round"/>`;
  };
  const graduations = Array.from({ length: 40 }, (_, i) => {
    const a = (i / 40) * Math.PI * 2,
      r2 = i % 5 ? 252 : 268;
    return `M${470 + Math.cos(a) * 240} ${cy + Math.sin(a) * 240}L${470 + Math.cos(a) * r2} ${cy + Math.sin(a) * r2}`;
  }).join("");
  const y0 = R * 0.66;
  return `<svg viewBox="0 0 1000 ${R}" preserveAspectRatio="none" font-family="Caveat, cursive">
  <defs>
    <filter id="envol-main" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="5"/></filter>
    <path id="envol-anneau" d="M470 ${cy - 222}a222 222 0 1 1 -0.1 0"/>
    <radialGradient id="envol-tache"><stop offset="0" stop-color="#5a3a18" stop-opacity=".28"/><stop offset=".65" stop-color="#5a3a18" stop-opacity=".14"/><stop offset="1" stop-color="#5a3a18" stop-opacity="0"/></radialGradient>
    <radialGradient id="envol-goutte"><stop offset="0" stop-color="#1e140a" stop-opacity=".8"/><stop offset=".8" stop-color="#1e140a" stop-opacity=".55"/><stop offset="1" stop-color="#1e140a" stop-opacity="0"/></radialGradient>
  </defs>
  <!-- taches : café et encre -->
  <ellipse cx="800" cy="${R * 0.83}" rx="105" ry="88" fill="url(#envol-tache)"/>
  <circle cx="805" cy="${R * 0.83}" r="92" fill="none" stroke="#5a3a18" stroke-opacity=".2" stroke-width="6"/>
  <circle cx="160" cy="${R * 0.18}" r="70" fill="none" stroke="#5a3a18" stroke-opacity=".12" stroke-width="5"/>
  <circle cx="905" cy="${cy + 150}" r="15" fill="url(#envol-goutte)"/><circle cx="930" cy="${cy + 178}" r="6" fill="url(#envol-goutte)"/><circle cx="880" cy="${cy + 190}" r="4" fill="url(#envol-goutte)"/>
  <ellipse cx="300" cy="${y0 + 120}" rx="140" ry="22" fill="${encre}" opacity=".06" transform="rotate(-8 300 ${y0 + 120})"/>
  <g filter="url(#envol-main)" stroke-linecap="round">
    <!-- titre raturé puis réécrit -->
    ${t(70, 110, "Notes sur la", 60, crayon, -4, 'opacity=".55"')}${rature(68, 96, 300, crayon)}
    ${t(250, 150, "De la Magie ?", 80, "#2a1d12", -3)}
    <path d="M250 172c110 -18 260 6 330 -16M262 184c90 -8 200 0 290 -10" fill="none" stroke="#2a1d12" stroke-width="3"/>
    ${t(760, 95, "jour 79", 38, rouge, 6)}<path d="M748 108l130 14" stroke="${rouge}" stroke-width="2.5"/>
    <!-- le cercle, tracé deux fois, un peu de travers -->
    <g fill="none" stroke="${encre}" stroke-width="3" transform="rotate(-7 470 ${cy})">
      <circle cx="470" cy="${cy}" r="282"/><circle cx="474" cy="${cy + 3}" r="279" stroke-opacity=".45"/>
      <circle cx="470" cy="${cy}" r="244"/><circle cx="470" cy="${cy}" r="185"/>
      <path d="${graduations}"/>
      ${tri(470, cy, 176, false, false)}${tri(472, cy + 2, 176, true, false)}
      <path d="M470 ${cy - 176}L470 ${cy + 176}M318 ${cy - 88}L622 ${cy + 88}" stroke="${crayon}" stroke-width="2" stroke-dasharray="10 9"/>
      <circle cx="470" cy="${cy}" r="58" stroke="${rouge}"/><circle cx="472" cy="${cy - 2}" r="54" stroke="${rouge}" stroke-opacity=".5"/>
      <path d="M455 ${cy}a15 15 0 1 1 30 0a22 22 0 1 1 -44 0a30 30 0 1 1 60 0" stroke="${rouge}" stroke-width="2.5"/>
    </g>
    <text font-family="Cinzel, serif" font-size="24" fill="${encre}" transform="rotate(-7 470 ${cy})"><textPath href="#envol-anneau" textLength="1380" lengthAdjust="spacing">IGNIS · AQVA · VENTVS · TERRA · AVRA · LVX · VMBRA ·</textPath></text>
    <g fill="none" stroke-width="4" stroke-linejoin="round">
      <g stroke="${rouge}">${tri(455, cy - 115, 32, false, false)}</g>
      <g stroke="${bleu}">${tri(485, cy + 115, 32, true, false)}</g>
      <g stroke="#5a6b3a">${tri(355, cy + 15, 32, true, true)}</g>
      <g stroke="#6b7f99">${tri(585, cy - 15, 32, false, true)}</g>
    </g>
    <!-- annotations autour du cercle -->
    <g fill="none" stroke="${encre}" stroke-width="2.5">
      <path d="M840 ${cy - 250}c-50 20 -90 70 -150 95l14 -16m-14 16l20 6"/>
      <path d="M95 ${cy + 285}c30 -40 70 -70 130 -95l-8 20m8 -20l-21 -2"/>
      <path d="M770 ${cy + 60}c40 30 50 80 30 140" stroke="${bleu}"/><path d="M790 ${cy + 190}l10 12l10 -16" stroke="${bleu}"/>
      <path d="M612 ${cy - 30}c60 -10 120 -60 160 -110" stroke="${crayon}" stroke-dasharray="6 7"/>
    </g>
    ${t(705, cy - 262, "le feu appelle l'air", 40, rouge, 9)}
    ${t(60, cy + 330, "l'eau éteint, la terre retient", 40, bleu, -6)}
    ${t(770, cy - 120, "toujours", 34, crayon, 14)}${t(782, cy - 86, "5 cercles ?", 34, crayon, 14)}${rature(788, cy - 92, 120, crayon)}${t(800, cy - 50, "7 !!", 38, rouge, 14)}
    ${t(740, cy + 250, "AVRA = ?", 42, bleu, -8)}
    <rect x="735" y="${cy + 215}" width="160" height="50" rx="8" fill="none" stroke="${bleu}" stroke-width="2.5" transform="rotate(-8 735 ${cy + 215})"/>
    ${t(40, cy - 210, "ne pas", 36, encre, -14)}${t(45, cy - 172, "inverser", 36, encre, -14)}${t(50, cy - 134, "les pointes", 36, encre, -14)}
    <path d="M40 ${cy - 120}c40 0 80 -10 120 -30" fill="none" stroke="${encre}" stroke-width="2"/>
    <!-- texte du bas, de travers, avec ratures et ajouts -->
    ${t(80, y0, "L'aura ne ment jamais : elle trahit", 46, encre, -2)}
    ${t(80, y0 + 56, "la magie dominante de chacun.", 46, encre, -2)}
    ${t(560, y0 + 30, "(vérifié sur K.)", 32, crayon, -12)}
    ${t(95, y0 + 140, "Ne jamais puiser au-delà de soi,", 46, encre, 1.5)}
    ${t(95, y0 + 196, "l'épuisement guette celui qui", 46, encre, 1.5)}${t(632, y0 + 202, "ose", 46, encre, 1.5)}${rature(628, y0 + 190, 70)}${t(640, y0 + 160, "abuse", 38, rouge, -10)}
    <path d="M640 ${y0 + 168}l-8 26" stroke="${rouge}" stroke-width="2"/>
    ${t(80, y0 + 290, "D'où vient-elle ?", 50, rouge, -3)}${t(420, y0 + 286, "Personne ne sait…", 46, encre, -3)}
    <path d="M415 ${y0 + 278}h290" stroke="${encre}" stroke-width="3"/>
    ${t(470, y0 + 340, "moi si ?", 40, crayon, -5)}
    ${t(100, y0 + 365, "1. le feu", 38, crayon, 2)}${t(100, y0 + 405, "2. l'eau", 38, crayon, 2)}${t(100, y0 + 445, "3.", 38, crayon, 2)}${rature(140, y0 + 435, 140, crayon)}
    ${t(580, y0 + 430, "cf. Les Religions ✦", 42, bleu, -4)}
    <path d="M575 ${y0 + 445}c80 10 170 4 240 -8" fill="none" stroke="${bleu}" stroke-width="2.5"/>
    <!-- petits croquis dans les marges -->
    <g fill="none" stroke="${encre}" stroke-width="2.5">
      <path d="M870 ${y0 + 80}l30 -50l30 50l-60 -32h60z"/>
      <path d="M880 ${R * 0.08}c-20 -10 -40 10 -30 30s40 20 50 -5s-15 -50 -50 -45s-60 40 -45 75s70 45 100 15"/>
      <path d="M400 ${y0 + 460}c20 -40 0 -60 10 -90c10 30 30 40 20 70c10 -10 14 -20 12 -34c20 30 10 60 -16 70z" stroke="${rouge}"/>
      <path d="M560 ${R * 0.62}l12 -26l12 26l-28 -16h32l-28 16z" stroke="${crayon}"/>
    </g>
  </g>
</svg>`;
}

/* Retour au livre : on retombe à travers les nuages, une lumière dorée couvre tout, et le livre réapparaît
   en se posant doucement. Le voile est posé au-dessus du site : il survit au changement de page. */
export function redescendre(retour: () => void) {
  const pt = document.querySelector<HTMLElement>(".pt");
  if (!pt || matchMedia("(prefers-reduced-motion: reduce)").matches) return retour();

  const scene = document.createElement("div");
  scene.className = "descente";
  scene.setAttribute("aria-hidden", "true");
  const nuages = [0, 1, 2, 3, 4].map((i) => {
    const n = document.createElement("img");
    n.src = NUAGES[i % NUAGES.length];
    n.alt = "";
    n.className = "descente-nuage";
    n.style.left = `${[-20, 35, -5, 45, 10][i]}vw`;
    n.style.width = `${[85, 75, 95, 80, 90][i]}vw`;
    scene.appendChild(n);
    return n;
  });
  const voile = document.createElement("div");
  voile.className = "descente-voile";
  scene.appendChild(voile);
  document.body.appendChild(scene);
  document.documentElement.classList.add("envol-en-cours");
  // Sous le temple qui s'éloigne, le ciel.
  document.documentElement.style.background = "linear-gradient(#fff4e0,#cfdcec 60%,#b9cde6)";

  // 1. Le temple s'éloigne vers le haut pendant que l'on tombe ; les nuages filent de bas en haut.
  pt.animate(
    [
      { transform: "none" },
      { transform: "translateY(-45vh) scale(.82)" },
    ],
    { duration: 1500, easing: "cubic-bezier(.5,0,.75,.4)", fill: "forwards" },
  );
  nuages.forEach((n, i) =>
    n.animate(
      [
        { transform: "translateY(110vh) scale(1.3)", opacity: 1 },
        { transform: "translateY(-140vh) scale(.9)", opacity: 1 },
      ],
      { duration: 1300, delay: 150 + i * 160, easing: "cubic-bezier(.3,.3,.7,.9)", fill: "both" },
    ),
  );
  voile.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600, delay: 1100, easing: "ease-in", fill: "forwards" });

  // 2. Derrière la lumière, on revient au livre, qui se pose en se rapprochant légèrement.
  const t0 = performance.now();
  setTimeout(retour, 1750);
  const fin = () => {
    document.documentElement.classList.remove("envol-en-cours");
    document.documentElement.style.background = "";
    scene.remove();
  };
  const guetter = () => {
    const win = document.querySelector<HTMLElement>(".win");
    if (win && !document.querySelector(".pt") && performance.now() - t0 > 1900) {
      nuages.forEach((n) => n.remove());
      win.animate(
        [
          { transform: "scale(1.06)", filter: "blur(3px) brightness(1.15)" },
          { transform: "none", filter: "none" },
        ],
        { duration: 1100, easing: "cubic-bezier(.2,.7,.3,1)" },
      );
      voile.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 900, easing: "ease-out", fill: "forwards" }).onfinish = fin;
    } else if (performance.now() - t0 > 10000) fin();
    else requestAnimationFrame(guetter);
  };
  requestAnimationFrame(guetter);
}
