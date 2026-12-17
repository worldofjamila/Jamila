// Dessin d'un sceau de l'alphabet des Sceaux Jumeaux (voir la règle du maître du jeu).
// [couronne, aile droite, aile gauche, racine]
export type SceauData = [number, number, number, number];

const HEADS: [string, React.ReactNode][] = [
  ["M30,26 L30,26", <circle key="h" cx="30" cy="17" r="8.5" />],
  ["M21,11 A9,9 0 0 0 39,11 M30,20 L30,26", null],
  ["M30,6 L38.5,25 L21.5,25 Z", null],
  ["M30,7 L39,17 L30,27 L21,17 Z", null],
  ["M22,9 L38,25 M38,9 L22,25 M30,17 L30,26", <circle key="h" cx="30" cy="5.5" r="2.2" fill="currentColor" stroke="none" />],
];
const FEET: [string, React.ReactNode][] = [
  ["", <circle key="f" cx="30" cy="84" r="3.4" fill="currentColor" stroke="none" />],
  ["M30,80 L21,93 M30,80 L39,93", null],
  ["M30,80 Q30,93 19,90", null],
  ["M30,80 Q30,93 41,90", null],
  ["M19,81 L41,81", null],
  ["M30,80 L30,84", <circle key="f" cx="30" cy="89" r="5" />],
];
const YS = [34, 42, 50, 58, 66];

export function Sceau({ s, size = 64 }: { s: SceauData; size?: number }) {
  const [h, r, l, f] = s;
  let d = `M30,26 L30,80 ${HEADS[h][0]} ${FEET[f][0]}`;
  for (let i = 0; i < l; i++) d += ` M30,${YS[i]} Q24,${YS[i] - 1} 18,${YS[i] - 7}`;
  for (let i = 0; i < r; i++) d += ` M30,${YS[i]} Q36,${YS[i] - 1} 42,${YS[i] - 7}`;
  return (
    <svg viewBox="0 0 60 100" width={size * 0.6} height={size} aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
        <path d={d} />
        {HEADS[h][1]}
        {FEET[f][1]}
      </g>
    </svg>
  );
}
