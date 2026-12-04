import Link from "next/link";
import { Trophy } from "@/components/Illustrations";
import type { Metadata } from "next";
import { Suspense } from "react";
import { BracketTree } from "@/components/BracketTree";
import { PageHeader } from "@/components/PageHeader";
import { SeasonName } from "@/components/SeasonFacts";
import { StandingsTable } from "@/components/StandingsTable";
import { TeamBadge } from "@/components/TeamBadge";
import { apiGet } from "@/lib/server-api";
import type { Match, PoolStandings } from "@/lib/types";

export const metadata: Metadata = { title: "Classements" };

export default function ClassementsPage() {
  return (
    <>
      <PageHeader kicker={<SeasonName />} title="Classements">
        Les quatre premiers de chaque poule se qualifient pour les quarts de finale.
      </PageHeader>
      <Suspense fallback={<p className="text-subtle">Chargement des classements…</p>}>
        <Tables />
      </Suspense>
    </>
  );
}

async function Tables() {
  const [standings, bracket] = await Promise.all([
    apiGet<PoolStandings[]>("/standings"),
    apiGet<Match[]>("/bracket"),
  ]);
  const rows = standings.flatMap((p) => p.rows.map((r) => ({ ...r, pool: p })));
  const played = rows.filter((r) => r.played > 0);
  const attack = [...played].sort((a, b) => b.goals_for - a.goals_for)[0];
  const defence = [...played].sort((a, b) => a.goals_against / a.played - b.goals_against / b.played)[0];
  const tiles = [
    ...standings.filter((p) => p.rows[0]?.played).map((p) => ({ k: `En tête · ${p.pool_name}`, r: p.rows[0], v: `${p.rows[0].points} pts` })),
    ...(attack ? [{ k: "Meilleure attaque", r: attack, v: `${attack.goals_for} buts` }] : []),
    ...(defence ? [{ k: "Meilleure défense", r: defence, v: `${defence.goals_against} encaissé${defence.goals_against > 1 ? "s" : ""}` }] : []),
  ];
  return (
    <>
      {tiles.length > 0 && (
        <ul aria-label="Les leaders" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {tiles.map((t) => (
            <li key={t.k}>
              <Link
                href={`/equipes/${t.r.team.slug}`}
                className="flex h-full items-center gap-3 rounded-2xl border border-line bg-surface p-3 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md sm:p-4"
                style={{ borderTop: `4px solid ${t.r.team.primary_color}` }}
              >
                <TeamBadge team={t.r.team} size="lg" />
                <span className="min-w-0">
                  <span className="block text-[11px] font-bold uppercase tracking-wide text-lds-red">{t.k}</span>
                  <span className="block truncate font-black">{t.r.team.short_name}</span>
                  <span className="block text-lg font-black tabular-nums text-heading">{t.v}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="grid gap-6 xl:grid-cols-2">
        {standings.map((p) => (
          <StandingsTable key={p.pool_code} pool={p} headingLevel={2} />
        ))}
      </div>
      <p className="text-xs text-subtle">
        Départage selon les critères de la saison (points, confrontations directes, différence de
        buts…). * égalité à départager par la commission.
      </p>
      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-2xl font-black tracking-tight text-heading">
          <Trophy className="h-9 w-9" />
          Phases finales
        </h2>
        <BracketTree matches={bracket} />
      </section>
    </>
  );
}
