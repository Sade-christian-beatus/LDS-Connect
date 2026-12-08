// Course aux cinq trophées de la Ligue : leader(s), poursuivants et critère de chaque
// distinction, à partir des feuilles validées, des votes publiés et des classements.
// Chaque carte porte l'objet du trophée en illustration (coupe, soulier, gants, médaille, ballon).
import Link from "next/link";
import type { Contender, Trophy } from "@/lib/types";
import { TeamBadge } from "./TeamBadge";
import { TROPHY_ART } from "./TrophyArt";

const ACCENT: Record<string, { band: string; art: string; bar: string; unit: (v: number) => string }> = {
  winner: { band: "from-amber-300 via-lds-gold to-amber-600", art: "text-white/45", bar: "bg-lds-gold", unit: () => "pts" },
  top_scorer: { band: "from-lds-red via-red-700 to-red-950", art: "text-lds-gold/50", bar: "bg-lds-red", unit: (v) => `but${v > 1 ? "s" : ""}` },
  goalkeeper: { band: "from-sky-600 via-sky-800 to-slate-950", art: "text-white/30", bar: "bg-sky-600", unit: (v) => `clean sheet${v > 1 ? "s" : ""}` },
  man_of_the_match: { band: "from-lds-green via-pitch to-emerald-950", art: "text-lds-gold/50", bar: "bg-lds-green", unit: () => "fois" },
  best_player: { band: "from-violet-600 via-violet-800 to-indigo-950", art: "text-white/30", bar: "bg-violet-600", unit: (v) => `vote${v > 1 ? "s" : ""}` },
};

function Name({ c }: { c: Contender }) {
  const inner = <span className="truncate font-bold">{c.display_name}</span>;
  return c.person_id ? (
    <Link href={`/joueurs/${c.person_id}`} className="block min-w-0 truncate hover:underline">
      {inner}
    </Link>
  ) : c.team ? (
    <Link href={`/equipes/${c.team.slug}`} className="block min-w-0 truncate hover:underline">
      {inner}
    </Link>
  ) : (
    <span className="block truncate">{inner}</span>
  );
}

const same = (a: Contender, b: Contender) => a.display_name === b.display_name && a.team?.id === b.team?.id;

function TrophyCard({ t, compact }: { t: Trophy; compact: boolean }) {
  const a = ACCENT[t.code] ?? ACCENT.winner;
  const Art = TROPHY_ART[t.code] ?? TROPHY_ART.winner;
  const others = t.contenders.filter((c) => c.value > 0 && !t.leaders.some((l) => same(l, c)));
  const href = t.ballot_id ? `/votes/${t.ballot_id}` : t.code === "winner" ? "/classements" : "/statistiques#classements";
  const top = t.leaders[0];
  const shown = compact ? 1 : 3;
  // Bandeau doré : texte foncé pour le contraste ; les autres bandeaux sont sombres
  const ink = t.code === "winner" ? "text-pitch" : "text-white";
  return (
    <article
      className="group flex h-full flex-col overflow-hidden rounded-3xl border border-line bg-surface shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg"
      aria-label={t.title}
    >
      <header className={`relative isolate h-36 overflow-hidden bg-gradient-to-br px-4 pt-4 ${a.band} ${ink}`}>
        <span
          aria-hidden
          className="absolute -bottom-28 -right-20 -z-10 h-72 w-72 rounded-full opacity-25"
          style={{ background: "repeating-conic-gradient(from 0deg, rgba(255,255,255,.7) 0deg 5deg, transparent 5deg 15deg)" }}
        />
        <Art
          className={`absolute -bottom-3 -right-3 -z-10 h-32 w-32 -rotate-[8deg] drop-shadow-lg transition duration-500 group-hover:rotate-0 group-hover:scale-105 motion-reduce:transition-none ${a.art}`}
        />
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] opacity-85">Trophée</p>
        <h3 className="max-w-[68%] text-xl font-black leading-tight">{t.title}</h3>
        <span className="mt-2 inline-block rounded-full bg-black/30 px-2.5 py-0.5 text-[11px] font-semibold text-white">{t.status_label}</span>
      </header>
      <div className="flex flex-1 flex-col gap-3 p-4 text-ink">
        {!top ? (
          <p className="text-sm text-muted">
            {t.code === "best_player" && t.status === "upcoming" ? "Désigné par le vote du public en fin de saison." : "Aucun prétendant pour le moment."}
          </p>
        ) : (
          <div>
            <p className="mb-2 text-[11px] font-bold uppercase tracking-widest text-subtle">{t.status === "awarded" ? "Lauréat" : "En tête"}</p>
            <ul className="space-y-2.5">
              {t.leaders.slice(0, shown).map((l) => (
                <li
                  key={`${l.display_name}-${l.team?.id}`}
                  className="flex items-center gap-2.5"
                  // Le détail du vainqueur contient déjà ses points : pas de « 7 points, 7 points »
                  data-read-aloud={[l.display_name, l.detail || l.team?.name, t.code === "winner" ? "" : `${l.value} ${a.unit(l.value)}`].filter(Boolean).join(", ")}
                >
                  {l.team && <TeamBadge team={l.team} size="md" />}
                  <span className="min-w-0 flex-1 leading-tight">
                    <Name c={l} />
                    <span className="mt-0.5 block truncate text-xs text-subtle">{l.detail || l.team?.name}</span>
                  </span>
                  <span className="shrink-0 text-right leading-none">
                    <span className="block text-2xl font-black tabular-nums text-heading">{l.value}</span>
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-subtle">{a.unit(l.value)}</span>
                  </span>
                </li>
              ))}
            </ul>
            {t.leaders.length > shown && <p className="mt-2 text-xs text-subtle">et {t.leaders.length - shown} autre(s) à égalité</p>}
          </div>
        )}
        {compact && top && others[0] && (
          <p className="truncate rounded-xl bg-soft px-3 py-1.5 text-xs text-muted">
            Poursuivant : <strong className="font-bold text-heading">{others[0].display_name}</strong> · {others[0].value} {a.unit(others[0].value)}
          </p>
        )}
        {!compact && top && others.length > 0 && (
          <ol className="space-y-2 border-t border-line pt-3 text-sm">
            {others.slice(0, 3).map((c) => (
              <li key={`${c.display_name}-${c.team?.id}`}>
                <div className="flex items-center gap-2">
                  <span className="w-5 text-center text-xs font-bold text-subtle">{c.rank}</span>
                  {c.team && <TeamBadge team={c.team} size="sm" />}
                  <span className="min-w-0 flex-1 truncate">
                    <Name c={c} />
                  </span>
                  <span className="whitespace-nowrap text-xs font-semibold text-muted">
                    {c.value} {a.unit(c.value)}
                  </span>
                </div>
                <span aria-hidden className="ml-7 mt-1 block h-1 overflow-hidden rounded-full bg-soft">
                  <span className={`block h-full rounded-full ${a.bar}`} style={{ width: `${Math.round((100 * c.value) / Math.max(top.value, 1))}%` }} />
                </span>
              </li>
            ))}
          </ol>
        )}
        <p className="mt-auto text-[11px] leading-snug text-subtle">{t.criterion}</p>
        {!compact && (
          <Link href={href} className="text-xs font-semibold text-lds-green hover:underline dark:text-green-300">
            {t.ballot_id ? (t.status === "vote_open" ? "Voter →" : "Voir le vote →") : "Voir le classement →"}
          </Link>
        )}
      </div>
    </article>
  );
}

export function TrophyRace({ trophies, compact = false }: { trophies: Trophy[]; compact?: boolean }) {
  return (
    <ul
      className={
        compact
          ? "no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 lg:mx-0 lg:grid lg:grid-cols-5 lg:overflow-visible lg:px-0"
          : "grid gap-3 sm:grid-cols-2 xl:grid-cols-5"
      }
    >
      {trophies.map((t) => (
        <li key={t.code} className={compact ? "w-64 shrink-0 snap-start lg:w-auto" : ""}>
          <TrophyCard t={t} compact={compact} />
        </li>
      ))}
    </ul>
  );
}
