import { EmptyState, Trophy } from "@/components/Illustrations";
import { SectionTitle } from "@/components/SectionTitle";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeader } from "@/components/PageHeader";
import { BALLOT_KIND_LABEL, formatDateTime, remaining } from "@/lib/format";
import { apiGet } from "@/lib/server-api";
import type { BallotOut } from "@/lib/types";

export const metadata: Metadata = { title: "Votes du public" };

const KIND_ICON: Record<string, string> = {
  man_of_the_match: "⭐",
  goal_of_the_month: "⚽",
  player_of_the_season: "🏅",
  coach_of_the_season: "📋",
  team_of_the_season: "👕",
  special: "🏆",
};

export default function VotesPage() {
  return (
    <>
      <PageHeader kicker="À vous de jouer" title="Votes du public">
        Élisez l&apos;homme du match, le but du mois, le joueur de la saison… Un vote par numéro de téléphone, confirmé par un code
        reçu par SMS. Vote gratuit.
      </PageHeader>
      <Suspense fallback={<p className="text-subtle">Chargement des votes…</p>}>
        <Ballots />
      </Suspense>
    </>
  );
}

async function Ballots() {
  const ballots = await apiGet<BallotOut[]>("/ballots");
  const groups: [string, BallotOut[]][] = [
    ["Votes ouverts", ballots.filter((b) => b.state === "open")],
    ["Bientôt", ballots.filter((b) => b.state === "upcoming")],
    ["Votes terminés", ballots.filter((b) => b.state === "closed")],
  ];
  if (ballots.length === 0)
    return <EmptyState title="Aucun vote en cours pour le moment">Les votes ouvrent après les matchs et en fin de mois.</EmptyState>;
  const [hero, ...open] = groups[0][1];
  return (
    <>
      {hero && (
        <Link
          href={`/votes/${hero.id}`}
          className="group relative block overflow-hidden rounded-3xl bg-gradient-to-br from-lds-red via-red-800 to-[#3a0d0d] p-6 text-white shadow-xl transition hover:-translate-y-0.5 sm:p-8"
        >
          <div aria-hidden className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full border-[26px] border-lds-gold/15" />
          <Trophy className="pointer-events-none absolute bottom-4 right-6 hidden h-32 w-32 opacity-90 sm:block" />
          <p className="relative flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-lds-gold">
            <span className="h-2 w-2 rounded-full bg-lds-gold motion-safe:animate-pulse" />
            Vote ouvert · {BALLOT_KIND_LABEL[hero.kind]}
          </p>
          <p className="relative mt-2 max-w-2xl text-3xl font-black leading-tight sm:text-4xl">{hero.title}</p>
          <p className="relative mt-2 text-red-50">
            {remaining(hero.closes_at)} · {hero.is_paid ? "vote payant" : "gratuit"}, un vote par numéro
          </p>
          <span className="relative mt-5 inline-block rounded-full bg-white px-6 py-2.5 font-black text-lds-red shadow group-hover:bg-lds-gold group-hover:text-pitch">
            Je vote →
          </span>
        </Link>
      )}
      {[["Autres votes ouverts", open] as [string, BallotOut[]], ...groups.slice(1)]
        .filter(([, list]) => list.length)
        .map(([title, list]) => (
          <section key={title}>
            <SectionTitle bar={title === "Votes terminés" ? "bg-stone-400" : title === "Bientôt" ? "bg-lds-gold" : "bg-lds-red"}>{title}</SectionTitle>
            <ul className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {list.map((b) => (
                <li key={b.id}>
                  <Link
                    href={`/votes/${b.id}`}
                    className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-surface p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                  >
                    <span aria-hidden className={`absolute inset-x-0 top-0 h-1.5 ${b.state === "open" ? "bg-lds-red" : b.state === "upcoming" ? "bg-lds-gold" : "bg-stone-300"}`} />
                    <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-lds-red">
                      <span aria-hidden className="text-base">{KIND_ICON[b.kind] ?? "★"}</span>
                      {BALLOT_KIND_LABEL[b.kind]}
                    </span>
                    <span className="mt-1 block flex-1 text-xl font-black leading-tight">{b.title}</span>
                    <span className="mt-2 block text-sm text-muted">
                      {b.state === "open" && remaining(b.closes_at)}
                      {b.state === "upcoming" && `Ouverture le ${formatDateTime(b.opens_at)}`}
                      {b.state === "closed" &&
                        (b.results_visible ? "Résultats disponibles" : `Résultats le ${formatDateTime(b.results_publish_at)}`)}
                    </span>
                    <span
                      className={`mt-3 self-start rounded-full px-4 py-1.5 text-sm font-bold ${
                        b.state === "open" ? "bg-lds-red text-white group-hover:bg-red-700" : "bg-soft text-ink"
                      }`}
                    >
                      {b.state === "open" ? "Voter" : b.state === "closed" ? "Voir les résultats" : "En savoir plus"}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
    </>
  );
}
