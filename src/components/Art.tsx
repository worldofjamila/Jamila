/* Paysages et portraits dessinés (repris de la maquette) : utilisés quand aucune image n'a été ajoutée. */
export function artSvg(seed: number, a: string, b: string, c: string, sky?: string) {
  let r = Math.max(1, Math.floor(seed)) % 2147483647;
  const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  const hills = [a, b, c]
    .map((col, k) => {
      const y = 58 + k * 16;
      return `<path d="M0 ${y + rnd() * 10} Q30 ${y - 14 - rnd() * 14} 60 ${y + rnd() * 6} T120 ${y + rnd() * 6} V120H0z" fill="${col}"/>`;
    })
    .join("");
  return `<svg viewBox="0 0 120 120" preserveAspectRatio="xMidYMid slice"><rect width="120" height="120" fill="${sky || (a === "#141414" ? "#2a2a2a" : "#dbe6ee")}"/><circle cx="${25 + rnd() * 70}" cy="${20 + rnd() * 16}" r="${7 + rnd() * 8}" fill="#F1E3BE"/>${hills}</svg>`;
}

const PALETTES: [string, string, string, string?][] = [
  ["#95B1C6", "#7d9bb2", "#141414"],
  ["#E6D3A6", "#c9b37a", "#5c5546"],
  ["#141414", "#3a3a3a", "#95B1C6"],
  ["#cfdde8", "#95B1C6", "#5f86a3"],
  ["#d8c48f", "#141414", "#E6D3A6"],
  ["#95B1C6", "#5f86a3", "#141414", "#cfdde8"],
];

export function hashSeed(s: string) {
  let h = 7;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 2147483647;
  return h || 7;
}

/** Image de remplacement déterministe à partir d'un texte (id, titre…). */
export function Art({ seed, className = "art", style }: { seed: string; className?: string; style?: React.CSSProperties }) {
  const h = hashSeed(seed);
  const [a, b, c, sky] = PALETTES[h % PALETTES.length];
  return <div className={className} style={style} dangerouslySetInnerHTML={{ __html: artSvg((h % 60) + 1, a, b, c, sky) }} />;
}

const PORTRAITS: [string, string, string, string][] = [
  ["#95B1C6", "#141414", "#E6D3A6", "#141414"],
  ["#E6D3A6", "#5c3b2a", "#f0dcc0", "#5f86a3"],
  ["#b9c9a8", "#8a8a80", "#e2caa6", "#5c5546"],
  ["#dbe6ee", "#F1E3BE", "#ecd5b5", "#95B1C6"],
];

export function portraitSvg(seed: string) {
  const [bg, hair, skin, cloak] = PORTRAITS[hashSeed(seed) % PORTRAITS.length];
  return `<svg viewBox="0 0 200 250" preserveAspectRatio="xMidYMid slice"><rect width="200" height="250" fill="${bg}"/><circle cx="150" cy="60" r="26" fill="#F1E3BE" opacity=".7"/><path d="M0 200 60 150 110 185 160 140 200 170V250H0z" fill="#000" opacity=".12"/><path d="M40 250c0-48 26-78 60-78s60 30 60 78z" fill="${cloak}"/><path d="M80 176h40l-6 30H86z" fill="#000" opacity=".25"/><circle cx="100" cy="122" r="34" fill="${skin}"/><path d="M64 118c2-28 18-42 36-42s34 14 36 42c-8-10-22-16-36-16s-28 6-36 16z" fill="${hair}"/><path d="M84 128h10M106 128h10" stroke="#141414" stroke-width="3" stroke-linecap="round"/></svg>`;
}
