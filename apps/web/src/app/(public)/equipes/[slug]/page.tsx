// Présentation d'une équipe : affiche aux couleurs du club (rang, points, forme), prochain match,
// résultats, buteurs de l'équipe, effectif en maillots numérotés et encadrement.
// Joueurs : nom d'usage, poste, âge seulement (la compétition compte des mineurs).
import Link from "next/link";
import { Suspense } from "react";
import { MatchCard } from "@/components/MatchCard";
import { SectionTitle } from "@/components/SectionTitle";
import { readable, Shirt } from "@/components/Shirt";
import { TeamBadge } from "@/components/TeamBadge";
import { FavoriteButton } from "@/components/FavoriteButton";
import { formSpeech, matchSpeech } from "@/lib/a11y";
import { ageLabel, formatDate, formatTime, initials, POSITION_LABEL, POSITION_PLURAL, STAFF_LABEL } from "@/lib/format";
import { apiGet } from "@/lib/server-api";
import type { Match, PoolStandings, PublicTeamDetail, SeasonStats } from "@/lib/types";

const FORM: Record<string, string> = { V: "bg-lds-green", N: "bg-stone-400", D: "bg-lds-red" };
const ORDER = ["GK", "DF", "MF", "FW"] as const;

export default function EquipePage({ params }: PageProps<"/equipes/[slug]">) {
  return (
    <Suspense fallback={<div className="h-72 animate-pulse rounded-2xl bg-pitch/80" aria-label="Chargement de l'équipe…" />}>
      <Team params={params} />
    </Suspense>
  );
}

async function Team({ params }: { params: PageProps<"/equipes/[slug]">["params"] }) {
  const { slug } = await params;
  const [team, matches, standings, stats] = await Promise.all([
    apiGet<PublicTeamDetail>(`/teams/${encodeURIComponent(slug)}`),
    apiGet<Match[]>(`/matches?team=${encodeURIComponent(slug)}`),
    apiGet<PoolStandings[]>("/standings").catch(() => [] as PoolStandings[]),
    apiGet<SeasonStats>("/stats?limit=100").catch(() => ({ scorers: [], assists: [] }) as SeasonStats),
  ]);
  const pool = standings.find((p) => p.rows.some((r) => r.team.id === team.id));
  const row = pool?.rows.find((r) => r.team.id === team.id);
  const finished = matches.filter((m) => m.status === "finished").reverse();
  const live = matches.filter((m) => m.status === "live");
  const upcoming = matches.filter((m) => m.status === "scheduled");
  const next = live[0] ?? upcoming[0];
  const scorers = stats.scorers.filter((s) => s.team.id === team.id).slice(0, 5);
  const ink = team.secondary_color;

  return (
    <>
      <title>{`${team.name} · LDS Connect`}</title>
      <header
        className="relative overflow-hidden rounded-3xl text-white shadow-xl"
        style={{ background: `linear-gradient(115deg, ${team.primary_color} 0%, ${team.primary_color} 40%, #0a3a1e 100%)` }}
      >
        <div aria-hidden className="pointer-events-none absolute -right-16 -top-16 h-72 w-72 rounded-full border-[28px] border-white/10" />
        <div aria-hidden className="pointer-events-none absolute -bottom-24 right-40 h-56 w-56 rounded-full border-[18px] border-white/5" />
        <div className="relative grid gap-6 p-6 sm:p-8 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
            <nav aria-label="Fil d'Ariane" className="text-xs font-semibold text-white/75">
              <Link href="/equipes" className="hover:underline">
                Les 20 équipes
              </Link>{" "}
              › Poule {team.pool_code}
            </nav>
            <div className="mt-3 flex items-center gap-5">
              <span className="rounded-3xl bg-white/15 p-1.5 backdrop-blur">
                <TeamBadge team={team} size="hero" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-white/80">Région {team.region.name}</p>
                <h1 className="text-3xl font-black leading-tight sm:text-5xl">{team.name}</h1>
                <div className="mt-3">
                  <FavoriteButton slug={team.slug} name={team.name} />
                </div>
                {row && (
                  <div className="mt-2 flex items-center gap-2">
                    <span className="sr-only">Forme : {formSpeech(row.form) || "aucun match"}</span>
                    <span aria-hidden className="text-[11px] font-bold uppercase tracking-widest text-white/70">
                      Forme
                    </span>
                    <span aria-hidden className="flex gap-1">
                      {row.form.length ? (
                        row.form.map((f, i) => (
                          <span key={i} className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-black ring-2 ring-white/30 ${FORM[f]}`}>
                            {f}
                          </span>
                        ))
                      ) : (
                        <span className="text-sm text-white/70">—</span>
                      )}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
          <dl
            className="grid grid-cols-3 gap-2 text-center sm:grid-cols-5 lg:w-[30rem]"
            data-read-aloud={
              row
                ? `${row.rank === 1 ? "1re" : `${row.rank}e`} de la poule ${team.pool_code}, ${row.points} point${row.points > 1 ? "s" : ""}, ${row.played} match${row.played > 1 ? "s" : ""} joué${row.played > 1 ? "s" : ""} : ${row.won} victoire${row.won > 1 ? "s" : ""}, ${row.drawn} nul${row.drawn > 1 ? "s" : ""}, ${row.lost} défaite${row.lost > 1 ? "s" : ""} ; ${row.goals_for} but${row.goals_for > 1 ? "s" : ""} marqué${row.goals_for > 1 ? "s" : ""}, ${row.goals_against} encaissé${row.goals_against > 1 ? "s" : ""}.`
                : `Poule ${team.pool_code}, aucun match joué.`
            }
          >
            {[
              [row ? `${row.rank}e` : "–", `Poule ${team.pool_code}`],
              [String(row?.points ?? 0), "points"],
              [String(row?.played ?? 0), "joués"],
              [row ? `${row.won}-${row.drawn}-${row.lost}` : "0-0-0", "V-N-D"],
              [row ? `${row.goals_for}:${row.goals_against}` : "0:0", "buts"],
            ].map(([v, l]) => (
              <div key={l} className="rounded-2xl bg-black/25 px-1 py-3 backdrop-blur">
                <dt className="sr-only">{l}</dt>
                <dd className="text-2xl font-black tabular-nums">{v}</dd>
                <dd className="text-[11px] font-semibold uppercase tracking-wide text-white/75">{l}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div aria-hidden className="flex h-1.5">
          <span className="flex-1" style={{ background: team.primary_color }} />
          <span className="flex-1" style={{ background: ink }} />
          <span className="flex-1 bg-lds-gold" />
        </div>
      </header>

      {next && (
        <section aria-labelledby="prochain">
          <SectionTitle id="prochain" href={`/matchs/${next.id}`} more="Détail du match">
            {next.status === "live" ? "En direct" : "Prochain match"}
          </SectionTitle>
          <div className="flex flex-col items-stretch gap-4 rounded-2xl border border-line bg-surface p-4 shadow-sm sm:flex-row sm:items-center sm:p-5">
            <div className="flex flex-1 items-center justify-center gap-4 sm:justify-start" data-read-aloud={`${matchSpeech(next, { date: true })}${next.venue ? ` ${next.venue.name}.` : ""}`}>
              {next.home && <TeamBadge team={next.home} size="lg" />}
              <div className="text-center">
                <p className="text-lg font-black leading-tight">
                  {next.home?.short_name ?? "?"} <span className="text-subtle">–</span> {next.away?.short_name ?? "?"}
                </p>
                <p className="text-sm text-muted">
                  {next.status === "live"
                    ? `${next.home_score ?? 0} – ${next.away_score ?? 0} · ${next.live_minute ?? 0}'`
                    : `${formatDate(next.kickoff_at)} · ${formatTime(next.kickoff_at)}`}
                </p>
                <p className="text-xs text-subtle">{next.venue?.name}</p>
              </div>
              {next.away && <TeamBadge team={next.away} size="lg" />}
            </div>
            {next.status === "scheduled" && (
              <Link href={`/billetterie/${next.id}`} className="rounded-full bg-lds-gold px-5 py-2.5 text-center font-bold text-pitch shadow hover:brightness-105">
                ▶ Acheter mes billets
              </Link>
            )}
          </div>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <section aria-labelledby="resultats">
          <SectionTitle id="resultats" href="/resultats" more="Tous les résultats">
            Résultats
          </SectionTitle>
          {finished.length ? (
            <div className="grid gap-3">
              {finished.slice(0, 4).map((m) => (
                <MatchCard key={m.id} match={m} />
              ))}
            </div>
          ) : (
            <p className="rounded-2xl border border-dashed border-line bg-surface p-5 text-center text-muted">Aucun match joué pour le moment.</p>
          )}
        </section>
        <section aria-labelledby="buteurs">
          <SectionTitle id="buteurs" bar="bg-lds-gold">
            Buteurs de l&apos;équipe
          </SectionTitle>
          {scorers.length ? (
            <ol className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface shadow-sm">
              {scorers.map((s, i) => (
                <li key={s.person_id} className="flex items-center gap-3 px-4 py-3" data-read-aloud={`${s.display_name}, ${s.value} but${s.value > 1 ? "s" : ""}`}>
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-black ${
                      i === 0 ? "bg-lds-gold text-pitch" : "bg-soft text-muted"
                    }`}
                  >
                    {i + 1}
                  </span>
                  <Link href={`/joueurs/${s.person_id}`} className="min-w-0 flex-1 truncate font-semibold hover:underline">
                    {s.display_name}
                  </Link>
                  <span className="text-xl font-black tabular-nums">{s.value}</span>
                  <span className="text-xs text-subtle">but{s.value > 1 ? "s" : ""}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="rounded-2xl border border-dashed border-line bg-surface p-5 text-center text-muted">Pas encore de but marqué.</p>
          )}
        </section>
      </div>

      <section aria-labelledby="effectif" className="space-y-4">
        <SectionTitle id="effectif">Effectif · {team.players.length} joueurs</SectionTitle>
        {ORDER.map((pos) => {
          const players = team.players.filter((p) => p.position === pos);
          if (!players.length) return null;
          return (
            <div key={pos}>
              <h3 className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-lds-red">
                {POSITION_PLURAL[pos]} <span className="rounded-full bg-soft px-2 py-0.5 text-muted">{players.length}</span>
              </h3>
              <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
                {players.map((p) => (
                  <li
                    key={p.person_id}
                    className="group relative flex h-full flex-col items-center gap-1 rounded-2xl border border-line bg-surface px-2 pb-3 pt-4 text-center shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                  >
                    <Shirt number={p.shirt_number} color={team.primary_color} trim={ink} className="h-14 w-14" />
                    {/* Le lien ne porte que le nom ; son pseudo-élément rend toute la carte cliquable */}
                    <Link href={`/joueurs/${p.person_id}`} className="mt-1 line-clamp-1 font-bold after:absolute after:inset-0 after:rounded-2xl group-hover:underline">
                      {p.display_name}
                    </Link>
                    <span className="text-xs text-subtle">
                      {[POSITION_LABEL[pos], ageLabel(p.age)].filter(Boolean).join(" · ")}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </section>

      {upcoming.length > 1 && (
        <section aria-labelledby="calendrier">
          <SectionTitle id="calendrier" href="/calendrier" more="Calendrier complet" bar="bg-lds-green">
            À venir
          </SectionTitle>
          <div className="grid gap-3 lg:grid-cols-2">
            {upcoming.slice(1).map((m) => (
              <MatchCard key={m.id} match={m} />
            ))}
          </div>
        </section>
      )}

      <section aria-labelledby="encadrement">
        <SectionTitle id="encadrement" bar="bg-lds-green">
          Encadrement
        </SectionTitle>
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {team.staff.map((s, i) => (
            <li key={i} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3 shadow-sm">
              <span
                aria-hidden
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-black"
                style={{ background: team.primary_color, color: readable(team.primary_color) }}
              >
                {initials(s.display_name)}
              </span>
              <span className="min-w-0">
                <span className="block truncate font-bold">{s.display_name}</span>
                <span className="block text-xs text-subtle">{STAFF_LABEL[s.function]}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
