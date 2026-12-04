// Maillot numéroté aux couleurs de l'équipe (compositions d'équipe). Dessin générique : ce
// n'est pas le maillot officiel du club.

export function readable(hex: string) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return "#ffffff";
  const n = parseInt(m[1], 16);
  const lum = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return lum > 0.6 ? "#1c1917" : "#ffffff";
}

export function Shirt({
  number,
  color,
  trim,
  className = "h-9 w-9",
}: {
  number: number | null | undefined;
  color: string;
  trim: string;
  className?: string;
}) {
  const ink = readable(color);
  return (
    <svg viewBox="0 0 40 40" className={`shrink-0 drop-shadow-sm ${className}`} aria-hidden>
      <path
        d="M14 3h12l3 2 9 5-4 9-5-2v20H11V17l-5 2-4-9 9-5Z"
        fill={color}
        stroke={trim.toLowerCase() === color.toLowerCase() ? ink : trim}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M15 3.2c1 2.6 2.7 3.8 5 3.8s4-1.2 5-3.8" fill="none" stroke={trim} strokeWidth="1.6" />
      <text x="20" y="27" textAnchor="middle" fontFamily="system-ui, sans-serif" fontSize="12" fontWeight="800" fill={ink}>
        {number ?? ""}
      </text>
    </svg>
  );
}
