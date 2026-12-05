"use client";
// Tableau de bord de l'équipe favorite (choix gardé dans le navigateur), ou choix du club.
import Link from "next/link";
import { useEffect, useState } from "react";
import { Countdown } from "@/components/Countdown";
import { MatchCard } from "@/components/MatchCard";
import { TeamBadge } from "@/components/TeamBadge";
import { setFavorite, useFavorite } from "@/lib/favorite";
import { formatDate, formatTime, NEWS_CATEGORY_LABEL } from "@/lib/format";
import type { Match, NewsArticle, PoolStandings, PublicTeam } from "@/lib/types";

type Data = { matches: Match[]; standings: PoolStandings[]; news: NewsArticle[] };

async function get<T>(path: string): Promise<T> {
  const r = await fetch(`/api/v1${path}`);
  if (!r.ok) throw new Error(String(r.status));
  return r.json() as Promise<T>;
}

export function FavoriteTeam({ teams }: { teams: PublicTeam[] }) {
  const fav = useFavorite();
  const [changing, setChanging] = useState(false);
  const team = teams.find((t) => t.slug === fav);
  if (fav === undefined) return <div className="h-48 animate-pulse rounded-2xl bg-soft" aria-label="Chargement…" />;
  if (!team || changing) return <Picker teams={teams} current={team?.slug} onPick={() => setChanging(false)} />;
  return <Dashboard team={team} onChange={() => setChanging(true)} />;
}

function Picker({ teams, current, onPick }: { teams: PublicTeam[]; current?: string; onPick: () => void }) {
  return (
    <section aria-labelledby="choisir" className="space-y-4">
      <h2 id="choisir" className="text-xl font-black text-heading">
        Quelle équipe soutenez-vous ?
      </h2>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {teams.map((t) => (
          <li key={t.slug}>
            <button
              type="button"
              aria-pressed={t.slug === current}
              onClick={() => {
                setFavorite(t.slug);
                onPick();
              }}
              className={`flex h-full w-full flex-col items-center gap-2 rounded-2xl border bg-surface p-4 text-center shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${
                t.slug === current ? "border-lds-green ring-2 ring-lds-green" : "border-line"
              }`}
            >
              <TeamBadge team={t} size="lg" />
              <span className="text-sm font-bold leading-tight text-heading">{t.name}</span>
              <span className="text-xs text-subtle">Région {t.region.name}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Dashboard({ team, onChange }: { team: PublicTeam; onChange: () => void }) {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let on = true;
    Promise.all([
      get<Match[]>(`/matches?team=${encodeURIComponent(team.slug)}`),
      get<PoolStandings[]>("/standings"),
      get<NewsArticle[]>(`/news?team=${encodeURIComponent(team.slug)}&limit=3`).catch(() => []),
    ])
      .then(([matches, standings, news]) => on && setData({ matches, standings, news }))
      .catch(() => on && setError(true));
    return () => {
      on = false;
    };
  }, [team.slug]);

  const pool = data?.standings.find((p) => p.rows.some((r) => r.team.id === team.id));
  const row = pool?.rows.find((r) => r.team.id === team.id);
  const live = data?.matches.find((m) => m.status === "live");
  const next = data?.matches.find((m) => m.status === "scheduled" && m.kickoff_at);
  const results = (data?.matches ?? []).filter((m) => m.status === "finished").reverse().slice(0, 3);

  return (
    <div className="space-y-6">
      <section
        aria-label={`${team.name}, mon équipe`}
        className="relative overflow-hidden rounded-3xl p-6 text-white shadow-xl sm:p-8"
        style={{ background: `linear-gradient(115deg, ${team.primary_color} 0%, ${team.primary_color} 45%, #0a3a1e 100%)` }}
      >
        <div aria-hidden className="pointer-events-none absolute -right-16 -top-16 h-72 w-72 rounded-full border-[28px] border-white/10" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-5">
            <span className="rounded-3xl bg-white/15 p-1.5">
              <TeamBadge team={team} size="hero" />
            </span>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-white/80">Mon équipe</p>
              <h2 className="text-3xl font-black leading-tight sm:text-4xl">{team.name}</h2>
              <div className="mt-3 flex flex-wrap gap-2 text-sm">
                <Link href={`/equipes/${team.slug}`} className="rounded-full bg-white px-4 py-2 font-bold text-pitch hover:bg-lds-gold">
                  Page de l&apos;équipe
                </Link>
                <button type="button" onClick={onChange} className="rounded-full px-4 py-2 font-semibold ring-1 ring-white/40 hover:bg-white/10">
                  Changer d&apos;équipe
                </button>
              </div>
            </div>
          </div>
          <dl className="grid grid-cols-4 gap-2 text-center lg:w-[26rem]">
            {[
              [row ? `${row.rank}e` : "–", pool ? `Poule ${pool.pool_code}` : "Rang"],
              [String(row?.points ?? 0), "points"],
              [String(row?.played ?? 0), "joués"],
              [row ? `${row.goals_for - row.goals_against >= 0 ? "+" : ""}${row.goals_for - row.goals_against}` : "0", "diff."],
            ].map(([v, l]) => (
              <div key={l} className="rounded-2xl bg-black/25 px-1 py-3">
                <dt className="sr-only">{l}</dt>
                <dd className="text-2xl font-black tabular-nums">{v}</dd>
                <dd className="text-[11px] font-semibold uppercase tracking-wide text-white/75">{l}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {error && <p className="rounded-2xl bg-soft p-4 text-sm text-muted">Impossible de charger les matchs pour le moment. Réessayez plus tard.</p>}
      {!data && !error && <div className="h-40 animate-pulse rounded-2xl bg-soft" aria-label="Chargement des matchs…" />}

      {data && (
        <div className="grid gap-6 lg:grid-cols-2">
          <section aria-labelledby="prochain" className="space-y-3">
            <h2 id="prochain" className="text-xl font-black text-heading">
              {live ? "En direct" : "Prochain match"}
            </h2>
            {live ? (
              <MatchCard match={live} />
            ) : next ? (
              <div className="space-y-3 rounded-2xl bg-pitch p-5 text-white shadow">
                <p className="text-center text-sm text-white/80">
                  {formatDate(next.kickoff_at)} · {formatTime(next.kickoff_at)} · {next.venue?.name ?? `Poule ${next.pool_code}`}
                </p>
                <div className="flex items-center justify-center gap-4">
                  {next.home && <TeamBadge team={next.home} size="lg" />}
                  <span className="text-lg font-black">
                    {next.home?.short_name ?? "?"} – {next.away?.short_name ?? "?"}
                  </span>
                  {next.away && <TeamBadge team={next.away} size="lg" />}
                </div>
                <Countdown to={next.kickoff_at!} />
                <div className="flex justify-center">
                  <Link href={`/billetterie/${next.id}`} className="rounded-full bg-lds-gold px-5 py-2.5 font-bold text-pitch hover:brightness-105">
                    Acheter mes billets
                  </Link>
                </div>
              </div>
            ) : (
              <p className="rounded-2xl border border-dashed border-line bg-surface p-5 text-center text-muted">Aucun match programmé.</p>
            )}
          </section>
          <section aria-labelledby="resultats" className="space-y-3">
            <h2 id="resultats" className="text-xl font-black text-heading">
              Derniers résultats
            </h2>
            {results.length ? (
              <div className="grid gap-3">
                {results.map((m) => (
                  <MatchCard key={m.id} match={m} />
                ))}
              </div>
            ) : (
              <p className="rounded-2xl border border-dashed border-line bg-surface p-5 text-center text-muted">Pas encore de match joué.</p>
            )}
          </section>
          {data.news.length > 0 && (
            <section aria-labelledby="club-news" className="space-y-3 lg:col-span-2">
              <h2 id="club-news" className="text-xl font-black text-heading">
                Actualités du club
              </h2>
              <ul className="grid gap-3 sm:grid-cols-3">
                {data.news.map((n) => (
                  <li key={n.slug} className="relative rounded-2xl border border-line bg-surface p-4 shadow-sm hover:shadow-md">
                    <p className="text-xs text-subtle">
                      {NEWS_CATEGORY_LABEL[n.category]} · {formatDate(n.published_at)}
                    </p>
                    <h3 className="mt-1 font-bold leading-snug text-heading">
                      <Link href={`/actualites/${n.slug}`} className="after:absolute after:inset-0 hover:underline">
                        {n.title}
                      </Link>
                    </h3>
                    <p className="mt-1 line-clamp-2 text-sm text-muted">{n.summary}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
