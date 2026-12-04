"use client";
// Tableau de bord de l'administration : matchs du jour et à venir, points à traiter (feuilles
// à valider, remboursements, votes mis de côté), chiffres clés de la saison.
import Link from "next/link";
import { MatchCard } from "@/components/MatchCard";
import { RequireAuth } from "@/components/RequireAuth";
import { formatFcfa } from "@/lib/format";
import type { Dashboard } from "@/lib/types";
import { useApi } from "@/lib/use-api";

export default function TableauDeBordPage() {
  return (
    <RequireAuth permission="audit:read">
      <Board />
    </RequireAuth>
  );
}

const ICONS = {
  licence: "M4 5h16v14H4zM8 10a2 2 0 1 0 4 0 2 2 0 1 0-4 0M7 16c.8-1.6 2.2-2.4 3-2.4s2.2.8 3 2.4M15 9h3M15 12h3",
  ticket: "M3 8a2 2 0 0 0 0 4v4h18v-4a2 2 0 0 1 0-4V4H3Zm11-4v12",
  vote: "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9Z",
  sheet: "M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h7",
  refund: "M4 12a8 8 0 1 0 2.3-5.6M4 4v4h4",
  alert: "M12 3 2 20h20ZM12 10v4M12 17v.5",
};

function Icon({ d, className = "h-5 w-5" }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}

function Tile({
  label,
  value,
  hint,
  href,
  icon,
  accent,
}: {
  label: string;
  value: string | number;
  hint?: string;
  href: string;
  icon: string;
  accent: string;
}) {
  return (
    <Link
      href={href}
      className="group relative block overflow-hidden rounded-2xl border border-stone-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
    >
      <span aria-hidden className={`absolute inset-x-0 top-0 h-1 ${accent}`} />
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">{label}</p>
        <span className={`flex h-9 w-9 items-center justify-center rounded-xl text-white ${accent}`}>
          <Icon d={icon} />
        </span>
      </div>
      <p className="mt-1 text-3xl font-black tabular-nums text-pitch">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-stone-600">{hint}</p>}
    </Link>
  );
}

function Ring({ value }: { value: number }) {
  const r = 34;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 80 80" className="h-24 w-24 -rotate-90" aria-hidden>
      <circle cx="40" cy="40" r={r} fill="none" stroke="rgba(255,255,255,.15)" strokeWidth="8" />
      <circle cx="40" cy="40" r={r} fill="none" stroke="#f2c230" strokeWidth="8" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - value / 100)} />
    </svg>
  );
}

const SHORTCUTS = [
  { href: "/admin/equipes", label: "Registre" },
  { href: "/admin/calendrier", label: "Calendrier" },
  { href: "/admin/billetterie", label: "Billetterie" },
  { href: "/admin/votes", label: "Votes" },
  { href: "/admin/talents", label: "Talents" },
  { href: "/admin/journal", label: "Journal" },
];

function Board() {
  const { data, error } = useApi<Dashboard>("/admin/dashboard");
  if (error) return <p className="text-lds-red">{error}</p>;
  if (!data) return <div className="h-44 animate-pulse rounded-3xl bg-pitch/80" aria-label="Chargement du tableau de bord…" />;
  const c = data.counts;
  const progress = c.matches_total ? Math.round((c.matches_played / c.matches_total) * 100) : 0;
  const todo = [
    c.sheets_to_validate > 0 && { n: c.sheets_to_validate, text: "feuille(s) de match soumise(s) à valider", href: "/admin/calendrier", icon: ICONS.sheet, tone: "border-amber-400 bg-amber-50 text-amber-950" },
    c.refunds_due > 0 && { n: c.refunds_due, text: "commande(s) à rembourser", href: "/admin/billetterie", icon: ICONS.refund, tone: "border-lds-red bg-red-50 text-red-950" },
    c.votes_flagged > 0 && { n: c.votes_flagged, text: "vote(s) mis de côté à examiner", href: "/admin/votes", icon: ICONS.vote, tone: "border-violet-400 bg-violet-50 text-violet-950" },
    c.licences_blocked > 0 && { n: c.licences_blocked, text: "licence(s) suspendue(s) ou révoquée(s)", href: "/admin/equipes", icon: ICONS.alert, tone: "border-stone-400 bg-stone-50 text-stone-900" },
  ].filter(Boolean) as { n: number; text: string; href: string; icon: string; tone: string }[];
  const today = new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  return (
    <div className="space-y-6">
      <header className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#06180d] via-pitch to-lds-green p-6 text-white shadow-lg sm:p-7">
        <div aria-hidden className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full border-[26px] border-lds-gold/10" />
        <div className="relative flex flex-wrap items-center justify-between gap-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-lds-gold">{data.season}</p>
            <h1 className="text-3xl font-black tracking-tight sm:text-4xl">Tableau de bord</h1>
            <p className="mt-1 text-sm text-green-100 first-letter:uppercase">{today}</p>
            <nav aria-label="Accès rapides" className="mt-4 flex flex-wrap gap-2">
              {SHORTCUTS.map((s) => (
                <Link key={s.href} href={s.href} className="rounded-full bg-white/10 px-3 py-1.5 text-sm font-semibold ring-1 ring-white/15 hover:bg-white/20">
                  {s.label}
                </Link>
              ))}
            </nav>
          </div>
          <div className="flex items-center gap-4">
            <div className="relative" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="Avancement de la saison">
              <Ring value={progress} />
              <span className="absolute inset-0 flex items-center justify-center text-xl font-black">{progress} %</span>
            </div>
            <div className="text-sm">
              <p className="font-bold">Avancement de la saison</p>
              <p className="text-green-100">
                {c.matches_played} matchs joués sur {c.matches_total}
              </p>
              {data.live.length > 0 && (
                <p className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-lds-red px-2.5 py-0.5 text-xs font-bold">
                  <span className="h-1.5 w-1.5 rounded-full bg-white motion-safe:animate-pulse" />
                  {data.live.length} en direct
                </p>
              )}
            </div>
          </div>
        </div>
      </header>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile label="Licences actives" value={c.licences_active} href="/admin/equipes" icon={ICONS.licence} accent="bg-lds-green" />
        <Tile label="Billets vendus" value={c.tickets_sold} hint={`Recettes : ${formatFcfa(c.revenue_fcfa)}`} href="/admin/billetterie" icon={ICONS.ticket} accent="bg-lds-gold" />
        <Tile label="Scrutins ouverts" value={c.ballots_open} hint={`${c.votes_valid} vote(s) valide(s)`} href="/admin/votes" icon={ICONS.vote} accent="bg-lds-red" />
        <Tile
          label="Feuilles à valider"
          value={c.sheets_to_validate}
          hint={c.sheets_to_validate ? "En attente de la commission" : "Tout est à jour"}
          href="/admin/calendrier"
          icon={ICONS.sheet}
          accent={c.sheets_to_validate ? "bg-amber-500" : "bg-green-600"}
        />
      </div>

      <section aria-labelledby="a-traiter" className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5">
        <h2 id="a-traiter" className="flex items-center gap-2 text-lg font-black text-pitch">
          À traiter
          {todo.length > 0 && <span className="rounded-full bg-lds-red px-2 py-0.5 text-xs font-bold text-white">{todo.length}</span>}
        </h2>
        {todo.length === 0 ? (
          <p className="mt-1 text-sm text-green-800">✓ Rien en attente.</p>
        ) : (
          <ul className="mt-3 grid gap-2 md:grid-cols-2">
            {todo.map((t) => (
              <li key={t.text}>
                <Link href={t.href} className={`flex items-center gap-3 rounded-xl border-l-4 px-3 py-3 text-sm transition hover:brightness-95 ${t.tone}`}>
                  <Icon d={t.icon} />
                  <span className="flex-1">
                    <strong className="text-base tabular-nums">{t.n}</strong> {t.text}
                  </span>
                  <span aria-hidden>→</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {data.live.length > 0 && (
        <section className="space-y-2">
          <h2 className="flex items-center gap-2 text-lg font-black text-lds-red">
            <span className="h-2.5 w-2.5 rounded-full bg-lds-red motion-safe:animate-pulse" /> En direct
          </h2>
          <div className="grid gap-3 md:grid-cols-2">
            {data.live.map((m) => (
              <MatchCard key={m.id} match={m} />
            ))}
          </div>
        </section>
      )}

      <section className="space-y-2">
        <h2 className="text-lg font-black text-pitch">Prochains matchs</h2>
        {data.upcoming.length === 0 ? (
          <p className="text-sm text-stone-600">Aucun match programmé.</p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {data.upcoming.map((m) => (
              <MatchCard key={m.id} match={m} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
