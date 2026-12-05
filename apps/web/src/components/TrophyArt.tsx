// Illustrations originales des cinq trophées (SVG dessinés pour LDS Connect, aucun logo ni
// image externe) : coupe, soulier, gants, médaille, ballon. Décoratives : `aria-hidden`.
// Une seule couleur (currentColor) et des reflets blancs : lisibles sur tous les bandeaux.

type Art = { className?: string };

function Frame({ className = "", children }: Art & { children: React.ReactNode }) {
  return (
    <svg aria-hidden viewBox="0 0 120 120" className={className}>
      {children}
    </svg>
  );
}

const SHINE = { fill: "none", stroke: "#fff", strokeOpacity: 0.4, strokeLinecap: "round" as const };

/** Vainqueur de la Ligue : la coupe. */
export function CupArt(p: Art) {
  return (
    <Frame {...p}>
      <path d="M34 14h52v26c0 18-12 31-26 31S34 58 34 40Z" fill="currentColor" />
      <path d="M34 22H20c0 16 7 25 17 27M86 22h14c0 16-7 25-17 27" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" />
      <path d="M55 70h10v13H55Z" fill="currentColor" />
      <rect x="46" y="81" width="28" height="6" rx="2" fill="currentColor" />
      <path d="M40 89h40l5 19H35Z" fill="currentColor" />
      <rect x="50" y="95" width="20" height="6" rx="1.5" fill="#fff" opacity="0.35" />
      <path d="m60 28 3.5 7.2 7.9 1.1-5.7 5.6 1.3 7.8L60 46l-7 3.7 1.3-7.8-5.7-5.6 7.9-1.1Z" fill="#fff" opacity="0.45" />
      <path d="M42 20v18c0 10 4 18 11 23" {...SHINE} strokeWidth="4" />
    </Frame>
  );
}

/** Meilleur buteur : le soulier (vu de profil, pointe à droite). */
export function BootArt(p: Art) {
  return (
    <Frame {...p}>
      <path
        d="M24 24q13-4 27 1l5 18q8 11 28 15 21 4 24 16 2 11-8 12H22q-6 0-6-8l2-46q0-6 6-8Z"
        fill="currentColor"
      />
      <rect x="13" y="86" width="96" height="7" rx="3.5" fill="currentColor" />
      {[20, 36, 64, 82, 98].map((x) => (
        <rect key={x} x={x} y="91" width="7" height="9" rx="2" fill="currentColor" />
      ))}
      <path d="m54 41 9-5m-4 12 10-5m-3 10 10-5m-2 8 9-4" {...SHINE} strokeWidth="3" />
      <path d="M22 72q40-6 84 4" {...SHINE} strokeWidth="3" />
      <path d="M25 32v30" {...SHINE} strokeWidth="4" />
    </Frame>
  );
}

/** Meilleur gardien : le gant. */
export function GloveArt(p: Art) {
  return (
    <Frame {...p}>
      <rect x="37" y="14" width="13" height="42" rx="6.5" fill="currentColor" />
      <rect x="52" y="8" width="13" height="46" rx="6.5" fill="currentColor" />
      <rect x="67" y="11" width="13" height="44" rx="6.5" fill="currentColor" />
      <rect x="82" y="20" width="12" height="36" rx="6" fill="currentColor" />
      <rect x="36" y="42" width="58" height="42" rx="13" fill="currentColor" />
      <rect x="14" y="46" width="13" height="36" rx="6.5" transform="rotate(-38 20 64)" fill="currentColor" />
      <rect x="40" y="82" width="50" height="26" rx="5" fill="currentColor" />
      <rect x="40" y="88" width="50" height="7" fill="#fff" opacity="0.35" />
      <path d="M43 22v24M58 16v28M73 19v26" {...SHINE} strokeWidth="3" />
      <circle cx="65" cy="64" r="9" fill="none" stroke="#fff" strokeOpacity="0.35" strokeWidth="3" />
    </Frame>
  );
}

/** Homme du match : la médaille. */
export function MedalArt(p: Art) {
  return (
    <Frame {...p}>
      <path d="M36 6h18l14 38H50Z" fill="currentColor" opacity="0.65" />
      <path d="M84 6H66L52 44h18Z" fill="currentColor" opacity="0.85" />
      <circle cx="60" cy="76" r="32" fill="currentColor" />
      <circle cx="60" cy="76" r="23" fill="none" stroke="#fff" strokeOpacity="0.35" strokeWidth="3" />
      <path d="m60 61 4.6 9.4 10.4 1.5-7.5 7.3 1.8 10.3L60 84.6l-9.3 4.9 1.8-10.3-7.5-7.3 10.4-1.5Z" fill="#fff" opacity="0.5" />
      <path d="M38 66a24 24 0 0 1 12-14" {...SHINE} strokeWidth="4" />
    </Frame>
  );
}

/** Meilleur joueur : le ballon. */
export function BallArt(p: Art) {
  const c = 60;
  const at = (r: number, deg: number) => {
    const a = (deg * Math.PI) / 180;
    return [c + r * Math.cos(a), c + r * Math.sin(a)];
  };
  const pentagon = (r: number, deg: number, size: number) => {
    const [x, y] = at(r, deg);
    return (
      "M" +
      [0, 1, 2, 3, 4]
        .map((k) => {
          const a = ((deg - 180 + k * 72) * Math.PI) / 180;
          return `${(x + size * Math.cos(a)).toFixed(1)} ${(y + size * Math.sin(a)).toFixed(1)}`;
        })
        .join("L") +
      "Z"
    );
  };
  const outer = [0, 1, 2, 3, 4].map((k) => -90 + k * 72);
  return (
    <Frame {...p}>
      <circle cx={c} cy={c} r="46" fill="currentColor" />
      <path d={pentagon(0, 90, 13)} fill="#fff" opacity="0.45" />
      {outer.map((d) => (
        <path key={d} d={pentagon(36, d, 8)} fill="#fff" opacity="0.35" />
      ))}
      <g stroke="#fff" strokeOpacity="0.35" strokeWidth="2.5">
        {outer.map((d) => {
          const [x1, y1] = at(12, d);
          const [x2, y2] = at(28, d);
          return <line key={d} x1={x1} y1={y1} x2={x2} y2={y2} />;
        })}
      </g>
      <path d="M30 40a36 36 0 0 1 18-16" {...SHINE} strokeWidth="5" />
    </Frame>
  );
}

export const TROPHY_ART: Record<string, (p: Art) => React.ReactElement> = {
  winner: CupArt,
  top_scorer: BootArt,
  goalkeeper: GloveArt,
  man_of_the_match: MedalArt,
  best_player: BallArt,
};
