// Matchs en direct : scores poussés par l'API au fil des saisies des délégués (flux SSE),
// puis les prochains matchs et les derniers résultats.
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Countdown } from "@/components/Countdown";
import { LiveScores } from "@/components/LiveScores";
import { MatchCard } from "@/components/MatchCard";
import { PageHeader } from "@/components/PageHeader";
import { SeasonName } from "@/components/SeasonFacts";
import { SectionTitle } from "@/components/SectionTitle";
import { TeamBadge } from "@/components/TeamBadge";
import { formatDate, formatTime } from "@/lib/format";
import { apiGet } from "@/lib/server-api";
import type { Match } from "@/lib/types";

export const metadata: Metadata = { title: "Matchs en direct" };

export default function DirectPage() {
  return (
    <>
      <PageHeader kicker={<SeasonName />} title="Matchs en direct">
        Les scores arrivent en temps réel, saisis au stade par les délégués de la Ligue.
      </PageHeader>
      <Suspense fallback={<div className="h-40 animate-pulse rounded-2xl bg-soft" aria-label="Chargement des matchs…" />}>
        <Live />
      </Suspense>
    </>
  );
}

function NoLive({ next }: { next?: Match }) {
  return (
    <section aria-labelledby="pas-de-direct" className="rounded-3xl border border-dashed border-line bg-surface p-6 text-center shadow-sm sm:p-8">
      <h2 id="pas-de-direct" className="text-lg font-black text-heading">
        Aucun match en cours
      </h2>
      {next?.home && next.away && next.kickoff_at ? (
        <div className="mt-4 space-y-4">
          <p className="text-sm text-muted">Prochain coup d&apos;envoi</p>
          <Link href={`/matchs/${next.id}`} className="mx-auto flex max-w-md items-center justify-center gap-4 rounded-2xl p-2 hover:bg-soft">
            <TeamBadge team={next.home} size="lg" />
            <span className="text-left">
              <span className="block font-black text-heading">
                {next.home.short_name} – {next.away.short_name}
              </span>
              <span className="block text-sm text-subtle">
                {formatDate(next.kickoff_at)} · {formatTime(next.kickoff_at)}
              </span>
            </span>
            <TeamBadge team={next.away} size="lg" />
          </Link>
          <div className="mx-auto max-w-sm rounded-2xl bg-pitch p-3 text-white">
            <Countdown to={next.kickoff_at} />
          </div>
        </div>
      ) : (
        <p className="mt-2 text-sm text-muted">Les prochains matchs apparaîtront ici dès leur coup d&apos;envoi.</p>
      )}
    </section>
  );
}

async function Live() {
  const matches = await apiGet<Match[]>("/matches");
  const live = matches.filter((m) => m.status === "live");
  const upcoming = matches.filter((m) => m.status === "scheduled" && m.home && m.kickoff_at);
  const results = matches.filter((m) => m.status === "finished").slice(-4).reverse();
  return (
    <>
      <LiveScores initial={live} empty={<NoLive next={upcoming[0]} />} />
      {upcoming.length > 0 && (
        <section aria-labelledby="a-suivre">
          <SectionTitle id="a-suivre" href="/calendrier" more="Calendrier des matchs" bar="bg-lds-gold">
            À suivre
          </SectionTitle>
          <div className="grid gap-3 md:grid-cols-2">
            {upcoming.slice(0, 4).map((m) => (
              <MatchCard key={m.id} match={m} />
            ))}
          </div>
        </section>
      )}
      {results.length > 0 && (
        <section aria-labelledby="derniers">
          <SectionTitle id="derniers" href="/resultats" more="Tous les résultats" bar="bg-lds-green">
            Derniers résultats
          </SectionTitle>
          <div className="grid gap-3 md:grid-cols-2">
            {results.map((m) => (
              <MatchCard key={m.id} match={m} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
