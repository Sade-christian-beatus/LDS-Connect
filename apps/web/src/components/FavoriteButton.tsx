"use client";
// Bouton « Suivre cette équipe » (page d'une équipe) : la retient comme équipe favorite.
import Link from "next/link";
import { setFavorite, useFavorite } from "@/lib/favorite";

export function FavoriteButton({ slug, name }: { slug: string; name: string }) {
  const fav = useFavorite();
  if (fav === undefined) return null;
  const on = fav === slug;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        aria-pressed={on}
        onClick={() => setFavorite(on ? null : slug)}
        className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold shadow transition ${
          on ? "bg-white text-pitch" : "bg-black/25 text-white ring-1 ring-white/40 hover:bg-black/35"
        }`}
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill={on ? "#c1272d" : "none"} stroke="currentColor" strokeWidth="2" aria-hidden>
          <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" />
        </svg>
        {on ? "Mon équipe favorite" : "Suivre cette équipe"}
        <span className="sr-only"> : {name}</span>
      </button>
      {on && (
        <Link href="/mon-equipe" className="text-sm font-semibold text-white underline-offset-2 hover:underline">
          Voir mon tableau de bord →
        </Link>
      )}
    </div>
  );
}
