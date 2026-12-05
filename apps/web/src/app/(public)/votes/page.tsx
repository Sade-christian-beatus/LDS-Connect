// Votes du public : le vote ouvert en vedette (candidats, temps restant), le mode d'emploi en
// trois étapes, puis les votes ouverts, à venir et terminés (avec le lauréat quand il est publié).
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState } from "@/components/Illustrations";
import { PageHeader } from "@/components/PageHeader";
import { SectionTitle } from "@/components/SectionTitle";
import { TeamBadge } from "@/components/TeamBadge";
import { BallArt, BootArt, CupArt, MedalArt } from "@/components/TrophyArt";
import { BALLOT_KIND_LABEL, formatDateTime, remaining } from "@/lib/format";
import { apiGet } from "@/lib/server-api";
import type { BallotOut } from "@/lib/types";

export const metadata: Metadata = { title: "Votes du public" };

const KIND_ART: Record<string, (p: { className?: string }) => React.ReactElement> = {
  man_of_the_match: MedalArt,
  goal_of_the_month: BootArt,
  player_of_the_season: BallArt,
  coach_of_the_season: MedalArt,
  team_of_the_season: CupArt,
  special: CupArt,
};

const STEPS = [
  { t: "Choisissez", d: "votre favori parmi les candidats.", icon: "M9 12l2 2 4-4M5 4h14v16H5z" },
  { t: "Recevez un code", d: "par SMS sur votre téléphone.", icon: "M7 3h10v18H7zM11 18h2" },
  { t: "Confirmez", d: "votre vote : un seul par numéro.", icon: "M5 12l5 5L20 7" },
];

/** Part du temps de vote déjà écoulée (0 à 100). */
function elapsed(b: BallotOut) {
  const start = new Date(b.opens_at).getTime();
  const end = new Date(b.closes_at).getTime();
  return Math.min(100, Math.max(0, Math.round((100 * (Date.now() - start)) / Math.max(end - start, 1))));
}

export default function VotesPage() {
  return (
    <>
      <PageHeader kicker="À vous de jouer" title="Votes du public">
        Élisez l&apos;homme du match, le but du mois, le joueur de la saison… Un vote par numéro de téléphone, confirmé par un code
        reçu par SMS.
      </PageHeader>
      <ol aria-label="Comment voter" className="grid gap-3 sm:grid-cols-3">
        {STEPS.map((s, i) => (
          <li key={s.t} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-4 shadow-sm">
            <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-lds-red/10 text-lds-red">
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d={s.icon} />
              </svg>
              <span aria-hidden className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-lds-red text-[11px] font-black text-white">
                {i + 1}
              </span>
            </span>
            <span className="text-sm">
              <span className="block font-bold text-heading">{s.t}</span>
              <span className="text-muted">{s.d}</span>
            </span>
          </li>
        ))}
      </ol>
      <Suspense fallback={<p className="text-subtle">Chargement des votes…</p>}>
        <Ballots />
      </Suspense>
    </>
  );
}

function Hero({ b }: { b: BallotOut }) {
  const Art = KIND_ART[b.kind] ?? CupArt;
  const shown = b.options.slice(0, 4);
  return (
    <Link
      href={`/votes/${b.id}`}
      className="group relative isolate block overflow-hidden rounded-3xl bg-gradient-to-br from-lds-red via-red-800 to-[#2a0909] p-6 text-white shadow-xl transition hover:-translate-y-0.5 sm:p-8"
    >
      <span
        aria-hidden
        className="absolute -bottom-32 -right-24 -z-10 h-96 w-96 rounded-full opacity-20"
        style={{ background: "repeating-conic-gradient(from 0deg, rgba(255,255,255,.7) 0deg 5deg, transparent 5deg 15deg)" }}
      />
      <Art className="absolute -bottom-4 right-4 -z-10 hidden h-48 w-48 -rotate-6 text-lds-gold/60 drop-shadow-xl transition duration-500 group-hover:rotate-0 sm:block" />
      <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-lds-gold">
        <span className="h-2 w-2 rounded-full bg-lds-gold motion-safe:animate-pulse" />
        Vote ouvert · {BALLOT_KIND_LABEL[b.kind]}
      </p>
      <p className="mt-2 max-w-2xl text-3xl font-black leading-tight sm:text-4xl">{b.title}</p>
      {shown.length > 0 && (
        <ul className="mt-4 flex max-w-2xl flex-wrap gap-2" aria-label="Candidats">
          {shown.map((o) => (
            <li key={o.id} className="flex items-center gap-2 rounded-full bg-white/10 py-1 pl-1 pr-3 text-sm font-semibold ring-1 ring-white/15">
              {o.team ? <TeamBadge team={o.team} size="sm" /> : <span className="h-7 w-7 rounded-full bg-white/20" />}
              {o.label}
            </li>
          ))}
          {b.options.length > shown.length && <li className="self-center text-sm text-red-100">+ {b.options.length - shown.length} autres</li>}
        </ul>
      )}
      <div className="mt-5 max-w-md">
        <div className="flex justify-between text-xs text-red-100">
          <span>{remaining(b.closes_at)}</span>
          <span>{b.is_paid ? "Vote payant" : "Gratuit"}</span>
        </div>
        <span aria-hidden className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-white/15">
          <span className="block h-full rounded-full bg-lds-gold" style={{ width: `${elapsed(b)}%` }} />
        </span>
      </div>
      <span className="mt-6 inline-block rounded-full bg-white px-6 py-2.5 font-black text-lds-red shadow group-hover:bg-lds-gold group-hover:text-pitch">
        Je vote →
      </span>
    </Link>
  );
}

function Card({ b }: { b: BallotOut }) {
  const Art = KIND_ART[b.kind] ?? CupArt;
  const winner = b.state === "closed" && b.results_visible ? [...(b.results?.options ?? [])].sort((x, y) => x.rank - y.rank)[0] : undefined;
  const tone = b.state === "open" ? "text-lds-red" : b.state === "upcoming" ? "text-amber-600 dark:text-lds-gold" : "text-subtle";
  return (
    <Link
      href={`/votes/${b.id}`}
      className="group relative isolate flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-surface p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
    >
      <Art className={`absolute -right-4 -top-4 -z-10 h-24 w-24 rotate-12 opacity-15 ${tone}`} />
      <span className={`text-xs font-bold uppercase tracking-wide ${tone}`}>{BALLOT_KIND_LABEL[b.kind]}</span>
      <span className="mt-1 block text-xl font-black leading-tight text-heading">{b.title}</span>
      {winner ? (
        <span className="mt-3 block rounded-xl bg-soft p-3">
          <span className="text-[11px] font-bold uppercase tracking-wide text-subtle">Lauréat</span>
          <span className="mt-1 flex items-center gap-2">
            {winner.team && <TeamBadge team={winner.team} size="sm" />}
            <span className="min-w-0 flex-1 truncate font-bold text-ink">{winner.label}</span>
            <span className="text-sm font-black tabular-nums text-heading">{(winner.share * 100).toFixed(1).replace(".", ",")} %</span>
          </span>
          <span aria-hidden className="mt-2 block h-1 overflow-hidden rounded-full bg-line">
            <span className="block h-full rounded-full bg-lds-green" style={{ width: `${Math.round(winner.share * 100)}%` }} />
          </span>
        </span>
      ) : (
        <span className="mt-2 block text-sm text-muted">
          {b.options.length > 0 && `${b.options.length} candidat${b.options.length > 1 ? "s" : ""} · `}
          {b.state === "open" && remaining(b.closes_at)}
          {b.state === "upcoming" && `Ouverture le ${formatDateTime(b.opens_at)}`}
          {b.state === "closed" && `Résultats le ${formatDateTime(b.results_publish_at)}`}
        </span>
      )}
      {b.state === "open" && (
        <span aria-hidden className="mt-3 block h-1 overflow-hidden rounded-full bg-soft">
          <span className="block h-full rounded-full bg-lds-red" style={{ width: `${elapsed(b)}%` }} />
        </span>
      )}
      <span className="mt-auto pt-4">
        <span
          className={`inline-block rounded-full px-4 py-1.5 text-sm font-bold ${
            b.state === "open" ? "bg-lds-red text-white group-hover:bg-red-700" : "bg-soft text-ink group-hover:bg-line"
          }`}
        >
          {b.state === "open" ? "Voter" : b.state === "closed" ? "Voir les résultats" : "En savoir plus"}
        </span>
      </span>
    </Link>
  );
}

async function Ballots() {
  const ballots = await apiGet<BallotOut[]>("/ballots");
  if (ballots.length === 0)
    return <EmptyState title="Aucun vote en cours pour le moment">Les votes ouvrent après les matchs et en fin de mois.</EmptyState>;
  const open = ballots.filter((b) => b.state === "open");
  const groups = [
    { id: "ouverts", title: open.length > 1 ? "Autres votes ouverts" : "Votes ouverts", bar: "bg-lds-red", list: open.slice(1) },
    { id: "a-venir", title: "Bientôt", bar: "bg-lds-gold", list: ballots.filter((b) => b.state === "upcoming") },
    { id: "termines", title: "Votes terminés", bar: "bg-stone-400", list: ballots.filter((b) => b.state === "closed") },
  ].filter((g) => g.list.length);
  return (
    <>
      {open[0] && <Hero b={open[0]} />}
      {groups.length > 1 && (
        <nav aria-label="Aller à" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
          {groups.map((g) => (
            <a key={g.id} href={`#${g.id}`} className="whitespace-nowrap rounded-full bg-surface px-4 py-2 text-sm font-semibold text-heading ring-1 ring-line hover:ring-lds-green">
              {g.title} <span className="ml-1 rounded-full bg-soft px-2 py-0.5 text-xs text-muted">{g.list.length}</span>
            </a>
          ))}
        </nav>
      )}
      {groups.map((g) => (
        <section key={g.id} aria-labelledby={g.id} className="scroll-mt-24">
          <SectionTitle id={g.id} bar={g.bar}>
            {g.title}
          </SectionTitle>
          <ul className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {g.list.map((b) => (
              <li key={b.id}>
                <Card b={b} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
