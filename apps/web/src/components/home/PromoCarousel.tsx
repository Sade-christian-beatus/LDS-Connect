"use client";
// Carrousel promotionnel de l'accueil : billetterie, votes, espace partenaire… Défile seul
// toutes les 6 secondes (sauf si l'appareil réduit les animations ou si l'on survole), points de
// navigation et flèches au clavier.
import Link from "next/link";
import { useEffect, useState } from "react";

export type Promo = {
  id: string;
  kicker: string;
  title: string;
  text: string;
  href: string;
  cta: string;
  tone: "gold" | "red" | "green" | "partner";
};

const TONE: Record<Promo["tone"], { box: string; kicker: string; btn: string }> = {
  gold: { box: "bg-gradient-to-br from-lds-gold to-amber-500 text-pitch", kicker: "text-pitch/75", btn: "bg-pitch text-white" },
  red: { box: "bg-gradient-to-br from-lds-red to-red-900 text-white", kicker: "text-red-100", btn: "bg-white text-lds-red" },
  green: { box: "bg-gradient-to-br from-lds-green to-pitch text-white", kicker: "text-lds-gold", btn: "bg-white text-pitch" },
  partner: {
    box: "border-2 border-dashed border-lds-gold/70 bg-surface text-ink",
    kicker: "text-lds-red",
    btn: "bg-pitch text-white",
  },
};

export function PromoCarousel({ promos, label = "À ne pas manquer" }: { promos: Promo[]; label?: string }) {
  const [i, setI] = useState(0);
  const [hover, setHover] = useState(false);

  useEffect(() => {
    if (hover || promos.length < 2 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setI((n) => (n + 1) % promos.length), 6000);
    return () => clearInterval(t);
  }, [hover, promos.length]);

  if (promos.length === 0) return null;
  return (
    <section
      aria-roledescription="carrousel"
      aria-label={label}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onFocus={() => setHover(true)}
      onBlur={() => setHover(false)}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") setI((n) => (n + 1) % promos.length);
        if (e.key === "ArrowLeft") setI((n) => (n - 1 + promos.length) % promos.length);
      }}
      className="relative"
    >
      <div className="overflow-hidden rounded-2xl shadow-sm">
        <div className="flex transition-transform duration-500 ease-out" style={{ transform: `translateX(-${i * 100}%)` }}>
          {promos.map((p, n) => {
            const t = TONE[p.tone];
            return (
              <article
                key={p.id}
                aria-roledescription="diapositive"
                aria-label={`${n + 1} sur ${promos.length}`}
                aria-hidden={n !== i}
                className={`flex w-full shrink-0 flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center sm:p-7 ${t.box}`}
              >
                <div>
                  <p className={`text-xs font-bold uppercase tracking-[0.2em] ${t.kicker}`}>
                    {p.tone === "partner" ? "Espace partenaire" : p.kicker}
                  </p>
                  <p className="mt-1 text-2xl font-black leading-tight sm:text-3xl">{p.title}</p>
                  <p className="mt-1 max-w-2xl text-sm opacity-90 sm:text-base">{p.text}</p>
                </div>
                <Link href={p.href} tabIndex={n === i ? 0 : -1} className={`shrink-0 self-start rounded-full px-5 py-2.5 text-sm font-bold shadow sm:self-center ${t.btn}`}>
                  {p.cta}
                </Link>
              </article>
            );
          })}
        </div>
      </div>
      {promos.length > 1 && (
        <div className="mt-2 flex justify-center gap-1.5">
          {promos.map((p, n) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setI(n)}
              aria-label={`Afficher : ${p.title}`}
              aria-current={n === i}
              className={`h-2 rounded-full transition-all ${n === i ? "w-6 bg-lds-green" : "w-2 bg-line"}`}
            />
          ))}
        </div>
      )}
    </section>
  );
}
