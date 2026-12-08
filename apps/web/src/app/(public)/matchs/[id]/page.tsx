// Page publique d'un match : affiche, chronologie (buts, cartons, remplacements) et
// compositions des deux équipes, publiées dès que le délégué soumet la feuille de match.
import Link from "next/link";
import { Suspense } from "react";
import { LineupPitch } from "@/components/LineupPitch";
import { MatchHero } from "@/components/MatchHero";
import { Shirt } from "@/components/Shirt";
import { TeamBadge } from "@/components/TeamBadge";
import { minuteSpeech } from "@/lib/a11y";
import { formatDate, formatTime } from "@/lib/format";
import { apiGet } from "@/lib/server-api";
import type { Match, MatchDetail, PublicEvent, PublicLineupPlayer, PublicTeamSheet } from "@/lib/types";

const EVENT: Record<string, { icon: string; label: string }> = {
  goal: { icon: "⚽", label: "But" },
  penalty_goal: { icon: "⚽", label: "But sur penalty" },
  own_goal: { icon: "⚽", label: "But contre son camp" },
  penalty_missed: { icon: "✕", label: "Penalty manqué" },
  yellow_card: { icon: "🟨", label: "Carton jaune" },
  second_yellow: { icon: "🟨", label: "Second carton jaune" },
  red_card: { icon: "🟥", label: "Carton rouge" },
  substitution: { icon: "⇄", label: "Remplacement" },
};

export default function MatchPage({ params }: PageProps<"/matchs/[id]">) {
  return (
    <Suspense fallback={<div className="h-72 animate-pulse rounded-2xl bg-pitch/80" aria-label="Chargement…" />}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: { params: PageProps<"/matchs/[id]">["params"] }) {
  const { id } = await params;
  const d = await apiGet<MatchDetail>(`/matches/${encodeURIComponent(id)}/details`);
  const m = d.match;
  const title = `${m.home?.name ?? "À déterminer"} – ${m.away?.name ?? "À déterminer"}`;
  return (
    <>
      <title>{`${title} · LDS Connect`}</title>
      <h1 className="sr-only">{title}</h1>
      <Link href={m.status === "finished" ? "/resultats" : "/calendrier"} className="text-sm font-semibold text-lds-green hover:underline dark:text-green-300">
        ← {m.status === "finished" ? "Tous les résultats" : "Calendrier"}
      </Link>
      <MatchHero match={m}>
        <div className="flex flex-wrap items-center justify-center gap-2 text-sm text-green-100">
          {m.kickoff_at && (
            <span className="rounded-full bg-black/20 px-3 py-1">
              {formatDate(m.kickoff_at)} · {formatTime(m.kickoff_at)}
            </span>
          )}
          {d.referee && <span className="rounded-full bg-black/20 px-3 py-1">Arbitre : {d.referee}</span>}
          {d.attendance != null && <span className="rounded-full bg-black/20 px-3 py-1">{d.attendance} spectateurs</span>}
          {m.status === "scheduled" && (
            <Link href={`/billetterie/${m.id}`} className="rounded-full bg-lds-gold px-4 py-1.5 font-bold text-pitch hover:brightness-105">
              ▶ Billets
            </Link>
          )}
        </div>
      </MatchHero>

      {!d.lineups_published ? (
        <p className="rounded-2xl border border-dashed border-line bg-surface p-5 text-center text-muted">
          Les compositions des équipes seront publiées au coup d&apos;envoi, dès que le délégué aura transmis la feuille de match.
        </p>
      ) : (
        <>
          {d.events.length > 0 && <Timeline match={m} events={d.events} />}
          <section aria-labelledby="compositions">
            <h2 id="compositions" className="mb-3 flex items-center gap-2 text-xl font-black tracking-tight text-heading">
              <span aria-hidden className="h-5 w-1.5 rounded-full bg-lds-red" />
              Compositions
            </h2>
            {m.home && m.away && d.home && d.away && (
              <div className="mb-4">
                <LineupPitch home={m.home} away={m.away} homeStarters={d.home.starters} awayStarters={d.away.starters} />
              </div>
            )}
            <div className="grid gap-4 md:grid-cols-2">
              {m.home && d.home && <Lineup team={m.home} sheet={d.home} />}
              {m.away && d.away && <Lineup team={m.away} sheet={d.away} />}
            </div>
          </section>
        </>
      )}
    </>
  );
}

function Timeline({ match, events }: { match: Match; events: PublicEvent[] }) {
  return (
    <section aria-labelledby="temps-forts" className="rounded-2xl border border-line bg-surface p-4 shadow-sm sm:p-5">
      <h2 id="temps-forts" className="mb-3 text-lg font-black text-heading">
        Temps forts
      </h2>
      <ol className="space-y-1.5">
        {events.map((e, i) => {
          const home = e.team_id === match.home?.id;
          const ev = EVENT[e.type] ?? { icon: "•", label: e.type };
          const minute = `${e.minute}${e.added_time ? `+${e.added_time}` : ""}'`;
          const who = e.type === "substitution" && e.related ? `${e.related} remplace ${e.player}` : e.player;
          const assist = e.type === "goal" && e.related ? ` (passe : ${e.related})` : "";
          const team = (home ? match.home : match.away)?.name;
          // « 45e minute : but, A. Nikiéma (passe : O. Barro), pour Union Sportive des Tannounyan. »
          const said = `${minuteSpeech(e.minute, e.added_time)} : ${ev.label.toLowerCase()}, ${who}${assist}${team ? `, ${e.type === "own_goal" ? "contre" : "pour"} ${team}` : ""}.`;
          return (
            <li key={i} data-read-aloud={said} className={`flex items-center gap-3 ${home ? "" : "flex-row-reverse text-right"}`}>
              <span className="w-12 shrink-0 text-center text-sm font-black tabular-nums text-lds-red">{minute}</span>
              <span className="flex min-w-0 flex-1 items-center gap-2 rounded-xl bg-soft px-3 py-2 text-sm">
                <span aria-hidden>{ev.icon}</span>
                <span className="sr-only">{ev.label} : </span>
                <span className="min-w-0 truncate">
                  <strong>{who}</strong>
                  <span className="text-muted">{assist}</span>
                </span>
              </span>
              <span className="hidden w-1/3 shrink-0 sm:block" />
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** Une liste de joueurs lue d'une traite : « numéro 1, C. Nikiéma, gardien ; numéro 4, S. Konaté, capitaine ; … » */
function lineupSpeech(players: PublicLineupPlayer[]): string {
  return players
    .map((p) =>
      [p.shirt_number != null ? `numéro ${p.shirt_number}` : "", p.display_name, p.is_goalkeeper ? "gardien" : "", p.is_captain ? "capitaine" : ""]
        .filter(Boolean)
        .join(", "),
    )
    .join(" ; ");
}

function PlayerRow({ p, team }: { p: PublicLineupPlayer; team: NonNullable<Match["home"]> }) {
  return (
    <li className="flex items-center gap-3 py-1.5">
      <Shirt number={p.shirt_number} color={team.primary_color} trim={team.secondary_color} />
      <Link href={`/joueurs/${p.person_id}`} className="min-w-0 flex-1 truncate font-semibold hover:underline">
        {p.display_name}
      </Link>
      {p.is_goalkeeper && (
        <span className="rounded bg-soft px-1.5 py-0.5 text-[11px] font-bold text-muted" title="Gardien">
          <span aria-hidden>GA</span>
          <span className="sr-only">gardien</span>
        </span>
      )}
      {p.is_captain && (
        <span className="rounded bg-lds-gold px-1.5 py-0.5 text-[11px] font-black text-pitch" title="Capitaine">
          <span aria-hidden>C</span>
          <span className="sr-only">capitaine</span>
        </span>
      )}
    </li>
  );
}

function Lineup({ team, sheet }: { team: NonNullable<Match["home"]>; sheet: PublicTeamSheet }) {
  return (
    <article className="overflow-hidden rounded-2xl border border-line bg-surface shadow-sm">
      <header className="flex items-center gap-3 border-b border-line px-4 py-3" style={{ borderTop: `4px solid ${team.primary_color}` }}>
        <TeamBadge team={team} size="md" />
        <Link href={`/equipes/${team.slug}`} className="text-lg font-black hover:underline">
          {team.name}
        </Link>
      </header>
      <div className="px-4 py-2">
        <h3 className="text-xs font-bold uppercase tracking-widest text-subtle">Titulaires</h3>
        <ul className="divide-y divide-line" data-read-aloud={lineupSpeech(sheet.starters)}>
          {sheet.starters.map((p) => (
            <PlayerRow key={p.person_id} p={p} team={team} />
          ))}
        </ul>
        {sheet.substitutes.length > 0 && (
          <>
            <h3 className="mt-3 text-xs font-bold uppercase tracking-widest text-subtle">Remplaçants</h3>
            <ul className="divide-y divide-line opacity-90" data-read-aloud={lineupSpeech(sheet.substitutes)}>
              {sheet.substitutes.map((p) => (
                <PlayerRow key={p.person_id} p={p} team={team} />
              ))}
            </ul>
          </>
        )}
      </div>
    </article>
  );
}
