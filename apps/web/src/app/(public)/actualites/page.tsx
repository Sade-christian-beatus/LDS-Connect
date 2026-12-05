// Actualités de la Ligue : articles rédigés dans le back-office (communiqués, vie des clubs…)
// et nouvelles tirées automatiquement des données officielles : résultats de chaque journée,
// votes du public, ouverture de la billetterie, course aux trophées.
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeader } from "@/components/PageHeader";
import { SeasonName } from "@/components/SeasonFacts";
import { TeamBadge } from "@/components/TeamBadge";
import { formatDate, formatDateTime, formatFcfa } from "@/lib/format";
import { apiGet } from "@/lib/server-api";
import type { BallotOut, Match, MatchTickets, NewsArticle, TrophyRace } from "@/lib/types";

export const metadata: Metadata = { title: "Actualités" };

type Team = NonNullable<Match["home"]>;
type Item = {
  key: string;
  date: string;
  tag: keyof typeof TAGS;
  title: string;
  text: string;
  href: string;
  cta: string;
  teams?: Team[];
  pinned?: boolean;
};

const TAGS = {
  direct: { label: "En direct", tone: "bg-lds-red text-white" },
  resultats: { label: "Résultats", tone: "bg-lds-green text-white" },
  vote: { label: "Vote du public", tone: "bg-violet-600 text-white" },
  billetterie: { label: "Billetterie", tone: "bg-lds-gold text-pitch" },
  trophees: { label: "Trophées", tone: "bg-sky-700 text-white" },
  communique: { label: "Communiqué", tone: "bg-pitch text-white dark:bg-green-800" },
  competition: { label: "Compétition", tone: "bg-lds-green text-white" },
  clubs: { label: "Vie des clubs", tone: "bg-orange-600 text-white" },
  partenaires: { label: "Partenaires", tone: "bg-stone-700 text-white" },
} as const;

/** Articles rédigés : le texte complet est sur la page de l'article. */
function written(articles: NewsArticle[]): Item[] {
  return articles.map((a) => ({
    key: `news-${a.slug}`,
    date: a.published_at,
    tag: a.category,
    title: a.title,
    text: a.summary,
    href: `/actualites/${a.slug}`,
    cta: "Lire l'article",
    teams: a.team ? [a.team] : undefined,
    pinned: a.pinned,
  }));
}

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;

function build(articles: NewsArticle[], matches: Match[], ballots: BallotOut[], tickets: MatchTickets[], race: TrophyRace): Item[] {
  const items: Item[] = written(articles);
  const now = new Date().toISOString();

  for (const m of matches.filter((x) => x.status === "live" && x.home && x.away)) {
    items.push({
      key: `live-${m.id}`,
      date: now,
      tag: "direct",
      title: `${m.home!.name} – ${m.away!.name} : ${m.home_score ?? 0}-${m.away_score ?? 0}`,
      text: `Le match se joue en ce moment (${m.live_minute ?? 0}e minute). Suivez chaque but en temps réel.`,
      href: `/matchs/${m.id}`,
      cta: "Suivre le match",
      teams: [m.home!, m.away!],
    });
  }

  // Une actualité par journée terminée de chaque poule
  const rounds = new Map<string, Match[]>();
  for (const m of matches.filter((x) => x.status === "finished" && x.phase === "group")) {
    const k = `${m.pool_code}-${m.round_number}`;
    rounds.set(k, [...(rounds.get(k) ?? []), m]);
  }
  for (const [k, ms] of rounds) {
    const goals = ms.reduce((n, m) => n + (m.home_score ?? 0) + (m.away_score ?? 0), 0);
    const big = [...ms].sort((a, b) => Math.abs((b.home_score ?? 0) - (b.away_score ?? 0)) - Math.abs((a.home_score ?? 0) - (a.away_score ?? 0)))[0];
    const margin = Math.abs((big.home_score ?? 0) - (big.away_score ?? 0));
    const winner = (big.home_score ?? 0) > (big.away_score ?? 0) ? big.home : big.away;
    const [pool, round] = k.split("-");
    items.push({
      key: `round-${k}`,
      date: ms.map((m) => m.kickoff_at ?? "").sort().at(-1) ?? now,
      tag: "resultats",
      title: `Poule ${pool}, journée ${round} : ${plural(goals, "but")} en ${plural(ms.length, "match")}`,
      text:
        margin > 0 && winner
          ? `Plus large succès de la journée : ${winner.name} (${big.home?.short_name} ${big.home_score}-${big.away_score} ${big.away?.short_name}).`
          : "Une journée sans vainqueur : tous les matchs se sont terminés sur un nul.",
      href: "/resultats",
      cta: "Tous les résultats",
      teams: margin > 0 && winner ? [winner] : undefined,
    });
  }

  for (const b of ballots) {
    if (b.state === "open") {
      items.push({
        key: `ballot-${b.id}`,
        date: b.opens_at,
        tag: "vote",
        title: `Votez : ${b.title}`,
        text: `Le vote est ouvert jusqu'au ${formatDateTime(b.closes_at)}. Un code reçu par SMS suffit pour voter.`,
        href: `/votes/${b.id}`,
        cta: "Je vote",
      });
    } else if (b.state === "closed" && b.results_visible && b.results?.options.length) {
      const top = [...b.results.options].sort((x, y) => x.rank - y.rank)[0];
      items.push({
        key: `ballot-${b.id}`,
        date: b.closes_at,
        tag: "vote",
        title: `${b.title} : ${top.label} élu(e)`,
        text: `${top.label} l'emporte avec ${(top.share * 100).toFixed(1).replace(".", ",")} % des voix, sur ${plural(b.results.participants, "votant")}.`,
        href: `/votes/${b.id}`,
        cta: "Voir les résultats",
      });
    }
  }

  for (const t of tickets) {
    const onSale = t.types.filter((x) => x.state === "on_sale");
    if (!onSale.length || !t.match.home || !t.match.away) continue;
    const opened = onSale.map((x) => x.sales_open_at ?? "").filter(Boolean).sort()[0];
    items.push({
      key: `tickets-${t.match.id}`,
      date: opened && opened < now ? opened : now,
      tag: "billetterie",
      title: `Billets en vente : ${t.match.home.name} – ${t.match.away.name}`,
      text: `Match du ${formatDate(t.match.kickoff_at).toLowerCase()}. Places dès ${formatFcfa(Math.min(...onSale.map((x) => x.price_fcfa)))}, payées par mobile money.`,
      href: `/billetterie/${t.match.id}`,
      cta: "Réserver",
      teams: [t.match.home, t.match.away],
    });
  }

  const lastPlayed = matches.filter((m) => m.status === "finished").map((m) => m.kickoff_at ?? "").sort().at(-1);
  const scorer = race.trophies.find((t) => t.code === "top_scorer");
  const leader = scorer?.leaders[0];
  if (leader && lastPlayed) {
    items.push({
      key: "race-scorer",
      date: lastPlayed,
      tag: "trophees",
      title: `Meilleur buteur : ${leader.display_name} en tête avec ${plural(leader.value, "but")}`,
      text:
        scorer.leaders.length > 1
          ? `À égalité avec ${scorer.leaders.length - 1} autre(s) joueur(s). Le classement évolue après chaque feuille de match validée.`
          : "Le classement évolue après chaque feuille de match validée.",
      href: "/statistiques",
      cta: "La course aux trophées",
      teams: leader.team ? [leader.team as Team] : undefined,
    });
  }

  // Le direct d'abord, puis les articles à la une, puis du plus récent au plus ancien
  return items.sort(
    (a, b) =>
      Number(b.tag === "direct") - Number(a.tag === "direct") ||
      Number(!!b.pinned) - Number(!!a.pinned) ||
      b.date.localeCompare(a.date),
  );
}

export default function ActualitesPage() {
  return (
    <>
      <PageHeader kicker={<SeasonName />} title="Actualités">
        Communiqués de la Ligue, résultats, votes, billetterie et trophées : toutes les nouvelles de la saison.
      </PageHeader>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-soft" aria-label="Chargement des actualités…" />}>
        <News />
      </Suspense>
    </>
  );
}

function Tag({ tag }: { tag: Item["tag"] }) {
  return <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide ${TAGS[tag].tone}`}>{TAGS[tag].label}</span>;
}

async function News() {
  const optional = <T,>(p: Promise<T>, fallback: T) => p.catch(() => fallback);
  const [articles, matches, ballots, tickets, race] = await Promise.all([
    optional(apiGet<NewsArticle[]>("/news?limit=30"), []),
    apiGet<Match[]>("/matches"),
    optional(apiGet<BallotOut[]>("/ballots"), []),
    optional(apiGet<MatchTickets[]>("/tickets/matches"), []),
    optional(apiGet<TrophyRace>("/trophies"), { season: "", trophies: [] } as TrophyRace),
  ]);
  const items = build(articles, matches, ballots, tickets, race);
  if (!items.length) {
    return <p className="rounded-2xl border border-dashed border-line bg-surface p-6 text-center text-muted">Les premières nouvelles arriveront avec le coup d&apos;envoi de la saison.</p>;
  }
  const [first, ...rest] = items;
  return (
    <>
      <article className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-pitch to-[#0b3d22] p-6 text-white shadow-xl sm:p-8">
        <div className="relative flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div className="max-w-2xl space-y-3">
            <div className="flex items-center gap-3">
              <Tag tag={first.tag} />
              <time dateTime={first.date} className="text-xs text-white/70">
                {formatDate(first.date)}
              </time>
            </div>
            <h2 className="text-2xl font-black leading-tight sm:text-3xl">{first.title}</h2>
            <p className="text-green-50/85">{first.text}</p>
            <Link href={first.href} className="inline-block rounded-full bg-lds-gold px-5 py-2.5 font-bold text-pitch hover:brightness-105">
              {first.cta} →
            </Link>
          </div>
          {first.teams && (
            <div aria-hidden className="flex gap-3">
              {first.teams.map((t) => (
                <span key={t.id} className="rounded-3xl bg-white/15 p-1.5">
                  <TeamBadge team={t} size="hero" />
                </span>
              ))}
            </div>
          )}
        </div>
      </article>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {rest.map((n) => (
          <li key={n.key}>
            <article className="relative flex h-full flex-col gap-3 rounded-2xl border border-line bg-surface p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
              <div className="flex items-center justify-between gap-2">
                <Tag tag={n.tag} />
                <time dateTime={n.date} className="text-xs text-subtle">
                  {formatDate(n.date)}
                </time>
              </div>
              <h2 className="font-black leading-snug text-heading">
                <Link href={n.href} className="after:absolute after:inset-0 after:rounded-2xl hover:underline">
                  {n.title}
                </Link>
              </h2>
              <p className="text-sm text-muted">{n.text}</p>
              <div className="mt-auto flex items-center justify-between pt-1">
                <span className="text-sm font-semibold text-lds-green dark:text-green-300">{n.cta} →</span>
                {n.teams && (
                  <span aria-hidden className="flex -space-x-2">
                    {n.teams.map((t) => (
                      <TeamBadge key={t.id} team={t} size="sm" />
                    ))}
                  </span>
                )}
              </div>
            </article>
          </li>
        ))}
      </ul>
    </>
  );
}
