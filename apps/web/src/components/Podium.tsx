// Podium des trois premiers d'un classement individuel (or, argent, bronze), blason du club.
import Link from "next/link";
import type { StatRow } from "@/lib/types";
import { TeamBadge } from "./TeamBadge";

const STEP = [
  { h: "h-28 sm:h-32", bg: "from-lds-gold to-amber-500 text-pitch", label: "1er" },
  { h: "h-20 sm:h-24", bg: "from-stone-200 to-stone-400 text-pitch", label: "2e" },
  { h: "h-14 sm:h-16", bg: "from-amber-600 to-amber-800 text-white", label: "3e" },
];

export function Podium({ rows, unit, title }: { rows: StatRow[]; unit: string; title: string }) {
  if (rows.length === 0) return null;
  const top = rows.slice(0, 3);
  // Ordre visuel : 2e, 1er, 3e
  const visual = [top[1], top[0], top[2]].map((r, i) => (r ? { r, place: [1, 0, 2][i] } : null));
  return (
    <section aria-label={title} className="relative overflow-hidden rounded-3xl bg-gradient-to-b from-pitch to-[#06180d] px-4 pt-6 text-white shadow-lg sm:px-8">
      <p className="text-center text-xs font-bold uppercase tracking-[0.2em] text-lds-gold">{title}</p>
      <ol className="sr-only">
        {top.map((r) => (
          <li key={r.person_id}>
            {r.rank}e : {r.display_name}, {r.team.name}, {r.value} {unit}
          </li>
        ))}
      </ol>
      <div aria-hidden className="mx-auto mt-4 grid max-w-3xl grid-cols-3 items-end gap-2 sm:gap-4">
        {visual.map((v, i) =>
          v ? (
            <div key={i} className="flex flex-col items-center">
              <Link href={`/joueurs/${v.r.person_id}`} tabIndex={-1} className="flex flex-col items-center gap-1 pb-2 text-center hover:underline">
                <span className="rounded-2xl bg-white p-1.5 shadow-lg">
                  <TeamBadge team={v.r.team} size={v.place === 0 ? "xl" : "lg"} />
                </span>
                <span className={`font-black leading-tight ${v.place === 0 ? "text-lg sm:text-xl" : "text-sm sm:text-base"}`}>{v.r.display_name}</span>
                <span className="text-xs text-green-100/80">{v.r.team.short_name}</span>
              </Link>
              <div className={`flex w-full flex-col items-center justify-start rounded-t-xl bg-gradient-to-b pt-2 ${STEP[v.place].h} ${STEP[v.place].bg}`}>
                <span className="text-2xl font-black tabular-nums sm:text-3xl">{v.r.value}</span>
                <span className="text-[11px] font-bold uppercase tracking-wide opacity-80">{unit}</span>
              </div>
            </div>
          ) : (
            <div key={i} />
          ),
        )}
      </div>
    </section>
  );
}
