import { norm } from "@/lib/repertoire";

/* Couleurs des étiquettes : [fond, texte]. Les valeurs inconnues reçoivent une couleur stable tirée de leur nom. */
const KNOWN: Record<string, [string, string]> = {
  commerce: ["#fbe3a1", "#5a4100"],
  guerre: ["#f6c3bd", "#8a1f1f"],
  guilde: ["#c9e7b5", "#2f5a1e"],
  magie: ["#e2d1f2", "#4d2a6e"],
  paysan: ["#7a3e10", "#fff3e0"],
  politique: ["#c3daf2", "#1d3d66"],
  awtara: ["#c3daf2", "#1d3d66"],
  jamila: ["#c9e7b5", "#2f5a1e"],
  neutre: ["#f9cfae", "#7a3a0c"],
  kauh: ["#f6c3bd", "#8a1f1f"],
  ost: ["#fbe3a1", "#5a4100"],
  kibba: ["#e2d1f2", "#4d2a6e"],
  isod: ["#e6e2da", "#3a3328"],
  connue: ["#cde9c2", "#2f5a1e"],
  inconnue: ["#b3262d", "#fff"],
  trouve: ["#cde9c2", "#2f5a1e"],
  visite: ["#cde9c2", "#2f5a1e"],
  detruit: ["#b3262d", "#fff"],
  dirigeant: ["#fbe3a1", "#5a4100"],
};
const PALETTE: [string, string][] = [
  ["#28566a", "#eaf6fb"],
  ["#e2d1f2", "#4d2a6e"],
  ["#f1e2b8", "#5a4100"],
  ["#c3daf2", "#1d3d66"],
  ["#d4e7d0", "#2f5a1e"],
  ["#f2d0dc", "#7a1f45"],
  ["#5d4a8a", "#f2edff"],
  ["#e6e2da", "#3a3328"],
];
function tagColor(v: string): [string, string] {
  const n = norm(v);
  if (KNOWN[n]) return KNOWN[n];
  if (n.startsWith("inconnu")) return KNOWN.inconnue;
  if (n.startsWith("connu")) return n.includes(":") ? ["#c3daf2", "#1d3d66"] : KNOWN.connue;
  let h = 0;
  for (const ch of n) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return PALETTE[h % PALETTE.length];
}
export function Tag({ v }: { v: string }) {
  if (!v) return <span className="scp-tag none">—</span>;
  const [bg, fg] = tagColor(v);
  return (
    <span className="scp-tag" style={{ background: bg, color: fg }}>
      {v}
    </span>
  );
}
