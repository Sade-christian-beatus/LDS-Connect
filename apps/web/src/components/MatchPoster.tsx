// Affiche d'un match en vente : blasons sur tuiles blanches, fil d'Ariane, date et heure en grand,
// stade, catégories de billets et bouton d'achat. Toute la carte mène à l'achat.
import Link from "next/link";
import { formatFcfa, PHASE_LABEL } from "@/lib/format";
import type { MatchTickets } from "@/lib/types";
import { BurkinaFlag } from "./Flag";
import { PitchLines } from "./Illustrations";
import { TeamBadge } from "./TeamBadge";

const day = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).replace(".", "") : "Date à fixer";
const hour = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" }) : "--:--";

export function MatchPoster({ item, featured = false }: { item: MatchTickets; featured?: boolean }) {
  const { match: m, types } = item;
  const onSale = types.filter((t) => t.state === "on_sale");
  const soldOut = types.length > 0 && types.every((t) => t.state === "sold_out");
  const min = onSale.length ? Math.min(...onSale.map((t) => t.price_fcfa)) : null;
  const stage = m.phase === "group" ? `Poule ${m.pool_code} · Journée ${m.round_number}` : PHASE_LABEL[m.phase];
  const tile = featured ? "xl" : "lg";
  // Places restantes sur les catégories en vente : jauge, et alerte sous 15 %
  const quota = onSale.reduce((n, t) => n + (t.quota ?? 0), 0);
  const left = onSale.reduce((n, t) => n + (t.remaining ?? 0), 0);
  const almost = quota > 0 && left / quota < 0.15;
  return (
    <Link
      href={`/billetterie/${m.id}`}
      className="group relative block overflow-hidden rounded-3xl bg-gradient-to-br from-[#06180d] via-pitch to-lds-green text-white shadow-lg transition hover:-translate-y-0.5 hover:shadow-xl"
    >
      <PitchLines className="text-white/[0.06]" />
      <div aria-hidden className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full border-[26px] border-lds-gold/10" />
      <div className={`relative ${featured ? "p-6 sm:p-9" : "p-5 sm:p-6"}`}>
        <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-green-50">
          <BurkinaFlag />
          Ligue de la Souveraineté <span aria-hidden className="text-green-300">›</span> <span className="text-lds-gold">{stage}</span>
        </p>
        <div className={`mt-5 grid grid-cols-[1fr_auto_1fr] items-center gap-3 ${featured ? "sm:gap-8" : ""}`}>
          {[m.home, m.away].map((t, i) => (
            <div key={i} className={`flex flex-col items-center gap-2 text-center ${i === 1 ? "order-3" : ""}`}>
              <span className="rounded-2xl bg-white p-2 shadow-lg">
                {t ? <TeamBadge team={t} size={tile} /> : <span className="block h-16 w-16" />}
              </span>
              <span className={`font-black leading-tight ${featured ? "text-lg sm:text-2xl" : "text-base"}`}>{t?.name ?? "À déterminer"}</span>
            </div>
          ))}
          <div className="order-2 text-center">
            <p className="text-xs font-bold uppercase tracking-widest text-green-200">{day(m.kickoff_at)}</p>
            <p className={`font-black tabular-nums ${featured ? "text-5xl sm:text-6xl" : "text-4xl"}`}>{hour(m.kickoff_at)}</p>
            <p className="mt-1 text-xs text-green-100/80">{m.venue ? m.venue.city : "Stade à confirmer"}</p>
          </div>
        </div>
        {quota > 0 && (
          <div className="mx-auto mt-5 max-w-md">
            <div className="flex justify-between text-xs text-green-50/80">
              <span>{left.toLocaleString("fr-FR")} places restantes</span>
              {almost && <span className="rounded-full bg-lds-red px-2 font-bold text-white">Bientôt complet</span>}
            </div>
            <span aria-hidden className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-white/15">
              <span className={`block h-full rounded-full ${almost ? "bg-lds-red" : "bg-lds-gold"}`} style={{ width: `${Math.max(3, Math.round((100 * (quota - left)) / quota))}%` }} />
            </span>
          </div>
        )}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
          <ul className="flex flex-wrap gap-1.5 text-xs">
            {types.slice(0, featured ? 5 : 3).map((t) => (
              <li
                key={t.id}
                className={`rounded-full px-2.5 py-1 font-semibold ${t.state === "on_sale" ? "bg-white/10 text-white" : "bg-black/20 text-white/50 line-through"}`}
              >
                {t.name} · {formatFcfa(t.price_fcfa)}
              </li>
            ))}
          </ul>
          {soldOut ? (
            <span className="rounded-full bg-lds-red px-5 py-2.5 text-sm font-black">Complet</span>
          ) : min != null ? (
            <span className="rounded-full bg-lds-gold px-5 py-2.5 text-sm font-black text-pitch shadow group-hover:brightness-105">
              ▶ Billets dès {formatFcfa(min)}
            </span>
          ) : (
            <span className="rounded-full bg-white/15 px-5 py-2.5 text-sm font-bold">Bientôt en vente</span>
          )}
        </div>
      </div>
    </Link>
  );
}
