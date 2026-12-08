import { PitchLines, Stadium } from "@/components/Illustrations";
import { TrophyRace } from "@/components/TrophyRace";
import { leagueFacts } from "@/components/SeasonFacts";
import Link from "next/link";
import { Suspense } from "react";
import { Countdown } from "@/components/Countdown";
import { LiveScores } from "@/components/LiveScores";
import { matchSpeech } from "@/lib/a11y";
import { MatchCard } from "@/components/MatchCard";
import { MatchHero } from "@/components/MatchHero";
import { ScorersTable } from "@/components/ScorersTable";
import { StandingsTable } from "@/components/StandingsTable";
import { TeamBadge } from "@/components/TeamBadge";
import { Partners } from "@/components/home/Partners";
import { SectionTitle } from "@/components/SectionTitle";
import { type Promo, PromoCarousel } from "@/components/home/PromoCarousel";
import { type Story, Stories } from "@/components/home/Stories";
import { BALLOT_KIND_LABEL, formatDate, formatFcfa, formatTime, PHASE_LABEL } from "@/lib/format";
import { apiGet } from "@/lib/server-api";
import type { BallotOut, Match, MatchTickets, PoolStandings, PublicTeam, Season, SeasonStats, TrophyRace as TrophyRaceData, Venue } from "@/lib/types";

export default function Accueil() {
  return (
    <Suspense fallback={<HomeSkeleton />}>
      <HomeContent />
    </Suspense>
  );
}

function HomeSkeleton() {
  return <div className="h-80 animate-pulse rounded-2xl bg-pitch/80" aria-label="Chargement…" />;
}

const optional = <T,>(p: Promise<T>, fallback: T) => p.catch(() => fallback);

async function HomeContent() {
  const [season, matches, standings, stats, venues, onSale, ballots, teams, race] = await Promise.all([
    apiGet<Season>("/seasons/current"),
    apiGet<Match[]>("/matches"),
    apiGet<PoolStandings[]>("/standings"),
    apiGet<SeasonStats>("/stats?limit=5"),
    apiGet<Venue[]>("/venues"),
    optional(apiGet<MatchTickets[]>("/tickets/matches"), []),
    optional(apiGet<BallotOut[]>("/ballots"), []),
    apiGet<PublicTeam[]>("/teams"),
    apiGet<TrophyRaceData>("/trophies"),
  ]);
  const upcoming = matches.filter((m) => m.status === "scheduled" && m.home && m.kickoff_at);
  const next = upcoming[0];
  const results = matches.filter((m) => m.status === "finished").slice(-6).reverse();
  const nextTickets = next && onSale.find((x) => x.match.id === next.id);
  const minPrice = nextTickets?.types.filter((t) => t.state === "on_sale").map((t) => t.price_fcfa);
  const openBallots = ballots.filter((b) => b.state === "open");
  const live = matches.filter((m) => m.status === "live");
  // Ouagadougou vit à l'heure UTC : « aujourd'hui » se compare sur la date UTC
  const today = new Date().toISOString().slice(0, 10);
  const heroTitle = next?.kickoff_at?.slice(0, 10) === today ? "Match du jour" : "Prochain match";
  const stage = (m: Match) => (m.phase === "group" ? `Poule ${m.pool_code} · Journée ${m.round_number}` : PHASE_LABEL[m.phase]);
  const minFcfa = minPrice && minPrice.length > 0 ? Math.min(...minPrice) : null;

  // --- Stories : ce qui se passe dans la Ligue, en quelques diapositives
  const stories: Story[] = [];
  if (live.length)
    stories.push({
      id: "direct",
      cover: "En\ndirect",
      label: "En direct",
      tone: "live",
      slides: live.map((m) => ({
        kicker: `${stage(m)} · ${m.live_minute ?? 0}'`,
        title: `${m.home?.short_name ?? "?"} – ${m.away?.short_name ?? "?"}`,
        teams: [m.home ?? null, m.away ?? null],
        score: `${m.home_score ?? 0} – ${m.away_score ?? 0}`,
        href: `/matchs/${m.id}`,
        cta: "Suivre le match",
      })),
    });
  const finished = matches.filter((m) => m.status === "finished" && m.phase === "group");
  const lastRound = Math.max(0, ...finished.map((m) => m.round_number ?? 0));
  const roundResults = finished.filter((m) => m.round_number === lastRound);
  if (roundResults.length)
    stories.push({
      id: "resultats",
      cover: `Résultats\nJ${lastRound}`,
      label: `Journée ${lastRound}`,
      tone: "green",
      slides: roundResults.map((m) => ({
        kicker: `Poule ${m.pool_code} · Journée ${lastRound}`,
        title: `${m.home?.short_name ?? "?"} – ${m.away?.short_name ?? "?"}`,
        teams: [m.home ?? null, m.away ?? null],
        score: `${m.home_score ?? 0} – ${m.away_score ?? 0}`,
        href: `/matchs/${m.id}`,
        cta: "Voir le match",
      })),
    });
  if (standings.some((p) => p.rows[0]?.played))
    stories.push({
      id: "classement",
      cover: "Le\nclassement",
      label: "Classement",
      tone: "night",
      slides: standings.map((p) => ({
        kicker: `${p.pool_name} · ${p.host_city}`,
        title: `${p.rows[0].team.name} en tête`,
        team: p.rows[0].team,
        big: `${p.rows[0].points} pts`,
        text: p.rows
          .slice(1, 4)
          .map((r) => `${r.rank}e ${r.team.short_name} (${r.points})`)
          .join(" · "),
        href: "/classements",
        cta: "Tout le classement",
      })),
    });
  if (stats.scorers.length)
    stories.push({
      id: "buteurs",
      cover: "Top\nbuteurs",
      label: "Buteurs",
      tone: "red",
      slides: stats.scorers.slice(0, 3).map((r) => ({
        kicker: `Meilleurs buteurs · ${r.rank === 1 ? "1er" : `${r.rank}e`}`,
        title: r.display_name,
        team: r.team,
        big: `${r.value} but${r.value > 1 ? "s" : ""}`,
        text: r.team.name,
        href: "/statistiques",
        cta: "Toutes les statistiques",
      })),
    });
  const raceSlides = race.trophies
    .filter((t) => t.leaders.length)
    .map((t) => ({
      kicker: "La course aux trophées",
      title: t.title,
      team: t.leaders[0].team ?? null,
      big: t.leaders[0].display_name,
      text: t.criterion,
      href: "/statistiques",
      cta: "Voir la course",
    }));
  if (raceSlides.length) stories.push({ id: "trophees", cover: "Les 5\ntrophées", label: "Trophées", tone: "gold", slides: raceSlides });
  if (openBallots.length)
    stories.push({
      id: "votes",
      cover: "Votez",
      label: "Votes",
      tone: "red",
      slides: openBallots.map((b) => ({
        kicker: BALLOT_KIND_LABEL[b.kind] ?? "Vote du public",
        title: b.title,
        text: b.description ?? "Un vote par numéro, confirmé par SMS.",
        big: "🗳",
        href: `/votes/${b.id}`,
        cta: "Voter",
      })),
    });
  if (next && minFcfa != null)
    stories.push({
      id: "billets",
      cover: "Vos\nbillets",
      label: "Billets",
      tone: "gold",
      slides: [
        {
          kicker: `Billetterie · ${formatDate(next.kickoff_at)}`,
          title: `${next.home?.short_name ?? "?"} – ${next.away?.short_name ?? "?"}`,
          teams: [next.home ?? null, next.away ?? null],
          text: "Paiement mobile money · billet à QR code, valable même sans réseau.",
          href: `/billetterie/${next.id}`,
          cta: `Dès ${formatFcfa(minFcfa)}`,
        },
      ],
    });

  // --- Carrousel promotionnel
  const promos: Promo[] = [];
  if (next && minFcfa != null)
    promos.push({
      id: "billets",
      kicker: "Billetterie",
      title: `Votre place pour ${next.home?.short_name} – ${next.away?.short_name}`,
      text: `${formatDate(next.kickoff_at)} · paiement mobile money, billet à QR code sur votre téléphone.`,
      href: `/billetterie/${next.id}`,
      cta: `Dès ${formatFcfa(minFcfa)}`,
      tone: "gold",
    });
  if (openBallots[0])
    promos.push({
      id: "vote",
      kicker: "Votes du public",
      title: openBallots[0].title,
      text: "Un vote par numéro de téléphone, confirmé par SMS. Gratuit.",
      href: `/votes/${openBallots[0].id}`,
      cta: openBallots.length > 1 ? `Voter (${openBallots.length} votes ouverts)` : "Voter",
      tone: "red",
    });
  promos.push({
    id: "partenaire",
    kicker: "Espace partenaire",
    title: "Votre marque ici",
    text: "Associez votre marque à la Ligue de la Souveraineté : 20 équipes, 17 régions, des milliers de supporters chaque journée.",
    href: "/partenaires",
    cta: "Devenir partenaire",
    tone: "partner",
  });
  promos.push({
    id: "trophees",
    kicker: "Saison 2026-2027",
    title: "La course aux cinq trophées",
    text: "Vainqueur, meilleur buteur, meilleur gardien, homme du match, meilleur joueur : suivez-la en direct.",
    href: "/statistiques",
    cta: "Voir la course",
    tone: "green",
  });

  return (
    <>
      <h1 className="sr-only">Ligue de la Souveraineté, {season.name} : accueil</h1>
      <Stories stories={stories} />
      {/* Les matchs en cours passent avant le prochain match */}
      <LiveScores initial={live} />
      {next ? (
        <section aria-label={heroTitle}>
          <SectionTitle href={`/matchs/${next.id}`} more="Détail du match">
            {heroTitle}
          </SectionTitle>
          <MatchHero match={next}>
            <div className="space-y-4">
              <Countdown to={next.kickoff_at!} />
              <div className="flex flex-wrap justify-center gap-2">
                {minPrice && minPrice.length > 0 && (
                  <Link href={`/billetterie/${next.id}`} className="rounded-full bg-lds-gold px-5 py-2.5 font-bold text-pitch shadow hover:brightness-105">
                    Acheter mes billets · dès {formatFcfa(Math.min(...minPrice))}
                  </Link>
                )}
                <Link href="/calendrier" className="rounded-full border border-white/30 px-5 py-2.5 font-semibold text-white hover:bg-white/10">
                  Calendrier complet
                </Link>
              </div>
            </div>
          </MatchHero>
        </section>
      ) : (
        <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-pitch to-lds-green p-6 text-white sm:p-8">
          <Stadium className="pointer-events-none absolute -bottom-6 right-0 w-2/3 max-w-xl opacity-60" />
          <p className="text-sm font-semibold uppercase tracking-widest text-lds-gold">{season.name}</p>
          <p className="mt-1 text-3xl font-black sm:text-4xl">Ligue de la Souveraineté</p>
          <p className="mt-2 max-w-2xl text-green-50">
            {leagueFacts(teams, season)}
          </p>
        </section>
      )}

      <PromoCarousel promos={promos} />

      {upcoming.length > 1 && (
        <section>
          <SectionTitle href="/calendrier" more="Calendrier">
            À venir
          </SectionTitle>
          <ul className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2">
            {upcoming.slice(1, 9).map((m) => (
              <li key={m.id} className="w-64 shrink-0 snap-start" data-read-aloud={`${matchSpeech(m, { date: true })}${m.venue ? ` ${m.venue.name}.` : ""}`}>
                <div className="h-full overflow-hidden rounded-2xl border border-line bg-surface shadow-sm">
                  <div className="flex h-1.5">
                    <span className="flex-1" style={{ backgroundColor: m.home?.primary_color }} />
                    <span className="flex-1" style={{ backgroundColor: m.away?.primary_color }} />
                  </div>
                  <div className="p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-subtle">
                      {formatDate(m.kickoff_at)} · {formatTime(m.kickoff_at)}
                    </p>
                    <div className="mt-3 space-y-2">
                      {[m.home, m.away].map((t, i) =>
                        t ? (
                          <Link key={i} href={`/equipes/${t.slug}`} className="flex items-center gap-2 font-semibold hover:underline">
                            <TeamBadge team={t} size="sm" />
                            <span className="truncate">{t.name}</span>
                          </Link>
                        ) : null,
                      )}
                    </div>
                    <p className="mt-3 truncate text-xs text-subtle">{m.venue ? `${m.venue.name}` : `Poule ${m.pool_code}`}</p>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <SectionTitle href="/resultats" more="Tous les résultats">
          Derniers résultats
        </SectionTitle>
        {results.length === 0 ? (
          <p className="rounded-xl border border-dashed border-line p-4 text-sm text-muted">
            Coup d&apos;envoi de la {season.name.toLowerCase()} le {new Date(season.starts_on).toLocaleDateString("fr-FR")}.
          </p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {results.map((m) => (
              <MatchCard key={m.id} match={m} />
            ))}
          </div>
        )}
      </section>

      <section>
        <SectionTitle href="/classements" more="Classements complets">
          Classements
        </SectionTitle>
        <div className="grid gap-4 md:grid-cols-2">
          {standings.map((p) => (
            <StandingsTable key={p.pool_code} pool={p} compact />
          ))}
        </div>
      </section>

      <section aria-labelledby="course-trophees" className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-pitch via-[#0b3d22] to-black p-4 text-white shadow-xl sm:p-6">
        <PitchLines className="text-white/[0.07]" />
        <div className="relative mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-lds-gold">{season.name}</p>
            <h2 id="course-trophees" className="text-2xl font-black tracking-tight sm:text-3xl">
              La course aux trophées
            </h2>
            <p className="mt-1 text-sm text-white/75">Cinq distinctions, mises à jour après chaque feuille de match validée.</p>
          </div>
          <Link href="/statistiques" className="rounded-full bg-lds-gold px-4 py-2 text-sm font-bold text-pitch shadow hover:brightness-105">
            Statistiques et trophées →
          </Link>
        </div>
        <div className="relative">
          <TrophyRace trophies={race.trophies} compact />
        </div>
      </section>

      <section>
        <SectionTitle href="/statistiques" more="Statistiques">
          Meilleurs buteurs
        </SectionTitle>
        <ScorersTable rows={stats.scorers} unit="buts" empty="Aucun but marqué pour le moment." />
      </section>

      <section aria-label="Les équipes">
        <SectionTitle href="/equipes" more="Toutes les équipes">
          Les {teams.length} équipes
        </SectionTitle>
        {/* Mur des blasons : un club par région, un lien vers sa page */}
        <ul className="grid grid-cols-5 gap-2 rounded-2xl border border-line bg-surface p-3 shadow-sm sm:grid-cols-10 sm:gap-3 sm:p-4">
          {teams.map((t) => (
            <li key={t.id}>
              <Link
                href={`/equipes/${t.slug}`}
                title={t.name}
                className="group flex flex-col items-center gap-1 rounded-xl p-1 text-center transition hover:bg-soft"
              >
                <span className="transition group-hover:-translate-y-0.5 group-hover:scale-105">
                  <TeamBadge team={t} size="wall" />
                </span>
                <span className="w-full truncate text-[10px] font-semibold text-muted sm:text-[11px]">{t.short_name}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <SectionTitle>Lieux de la compétition</SectionTitle>
        <ul className="grid gap-3 sm:grid-cols-2">
          {season.pools.map((p) => (
            <li key={p.code} className="flex items-center gap-4 rounded-2xl border border-line bg-surface p-4 shadow-sm">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-pitch text-lg font-black text-lds-gold">
                {p.code}
              </span>
              <span>
                <span className="block text-xs font-semibold uppercase tracking-wide text-lds-red">
                  {p.name} · {p.host_city}
                </span>
                {venues
                  .filter((v) => v.city === p.host_city)
                  .map((v) => (
                    <span key={v.id} className="block text-sm font-medium">
                      {v.name}
                    </span>
                  ))}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <Partners />
    </>
  );
}
