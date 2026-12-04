/** Drapeau du Burkina Faso (dessin SVG, décoratif). */
export function BurkinaFlag({ className = "h-3.5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 30 20" className={`shrink-0 rounded-[2px] ${className}`} aria-hidden>
      <rect width="30" height="10" fill="#c1272d" />
      <rect y="10" width="30" height="10" fill="#1f7a3a" />
      <path d="m15 6 1.18 3.62h3.8l-3.08 2.24 1.18 3.62L15 13.24l-3.08 2.24 1.18-3.62-3.08-2.24h3.8Z" fill="#f2c230" />
    </svg>
  );
}
