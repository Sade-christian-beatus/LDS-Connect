// Les deux compositions sur un terrain : à l'horizontale sur ordinateur (domicile à gauche),
// à la verticale sur téléphone (domicile en haut). Dessin décoratif : les listes de la page donnent
// les mêmes informations aux lecteurs d'écran.
import type { Match, PublicLineupPlayer } from "@/lib/types";
import { Shirt } from "./Shirt";

type Team = NonNullable<Match["home"]>;
const ORDER: Record<string, number> = { GK: 0, DF: 1, MF: 2, FW: 3 };

/** Lignes du gardien vers l'attaque. Postes déclarés s'ils sont plausibles, sinon 4-3-3 indicatif. */
export function lines(starters: PublicLineupPlayer[]): PublicLineupPlayer[][] {
  const sorted = [...starters].sort(
    (a, b) =>
      Number(b.is_goalkeeper) - Number(a.is_goalkeeper) ||
      (ORDER[a.position ?? ""] ?? 2) - (ORDER[b.position ?? ""] ?? 2) ||
      (a.shirt_number ?? 99) - (b.shirt_number ?? 99),
  );
  const [gk, ...field] = sorted;
  if (!gk) return [];
  const lineOf = (p: PublicLineupPlayer) => (p.position && p.position !== "GK" ? p.position : "MF");
  const by = (pos: string) => field.filter((p) => lineOf(p) === pos);
  const declared = [by("DF"), by("MF"), by("FW")];
  if (declared.every((l) => l.length >= 1 && l.length <= 5)) return [[gk], ...declared];
  const shape = field.length >= 10 ? [4, 3, field.length - 7] : [Math.ceil(field.length / 3), Math.ceil(field.length / 3), field.length];
  const out: PublicLineupPlayer[][] = [[gk]];
  let i = 0;
  for (const n of shape) {
    out.push(field.slice(i, i + n));
    i += n;
  }
  return out.filter((l) => l.length);
}

function Marker({ p, team }: { p: PublicLineupPlayer; team: Team }) {
  return (
    <div className="flex w-16 flex-col items-center gap-0.5 sm:w-20">
      <div className="relative rounded-full bg-black/25 p-1 ring-1 ring-white/25">
        <Shirt number={p.shirt_number} color={team.primary_color} trim={team.secondary_color} className="h-8 w-8 sm:h-10 sm:w-10" />
        {p.is_captain && (
          <span className="absolute -right-1.5 -top-1 rounded-full bg-lds-gold px-1 text-[9px] font-black leading-4 text-pitch ring-1 ring-black/20">C</span>
        )}
      </div>
      <span className="max-w-full truncate rounded bg-black/35 px-1 text-[10px] font-semibold leading-4 text-white sm:text-[11px]">{p.display_name}</span>
    </div>
  );
}

function Half({ team, starters, away }: { team: Team; starters: PublicLineupPlayer[]; away?: boolean }) {
  const ls = lines(starters);
  return (
    <div className={`relative flex flex-1 justify-around py-2 md:px-2 md:py-0 ${away ? "flex-col-reverse md:flex-row-reverse" : "flex-col md:flex-row"}`}>
      {ls.map((l, i) => (
        <div key={i} className="flex items-center justify-around md:flex-col">
          {l.map((p) => (
            <Marker key={p.person_id} p={p} team={team} />
          ))}
        </div>
      ))}
    </div>
  );
}

export function LineupPitch({
  home,
  away,
  homeStarters,
  awayStarters,
}: {
  home: Team;
  away: Team;
  homeStarters: PublicLineupPlayer[];
  awayStarters: PublicLineupPlayer[];
}) {
  const line = "absolute border-white/45";
  return (
    <figure aria-hidden className="overflow-hidden rounded-2xl shadow-lg ring-1 ring-black/10">
      <div
        className="relative flex aspect-[5/8] flex-col md:aspect-[2/1] md:flex-row md:[--stripe-dir:90deg]"
        style={{
          background: "repeating-linear-gradient(var(--stripe-dir, 180deg), #1f7a3a 0 8%, #23873f 8% 16%)",
        }}
      >
        {/* Tracé du terrain (horizontal sur ordinateur, vertical sur téléphone) */}
        <span className={`${line} inset-2 rounded-md border-2`} />
        <span className={`${line} inset-x-2 top-1/2 border-t-2 md:inset-x-auto md:inset-y-2 md:left-1/2 md:top-auto md:border-l-2 md:border-t-0`} />
        <span className={`${line} left-1/2 top-1/2 h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 sm:h-32 sm:w-32`} />
        <span className={`${line} left-1/2 top-2 h-[13%] w-1/2 -translate-x-1/2 border-2 border-t-0 md:left-2 md:top-1/2 md:h-1/2 md:w-[12%] md:-translate-y-1/2 md:translate-x-0 md:border-l-0 md:border-t-2`} />
        <span className={`${line} bottom-2 left-1/2 h-[13%] w-1/2 -translate-x-1/2 border-2 border-b-0 md:bottom-auto md:left-auto md:right-2 md:top-1/2 md:h-1/2 md:w-[12%] md:-translate-y-1/2 md:translate-x-0 md:border-b-2 md:border-r-0`} />
        <Half team={home} starters={homeStarters} />
        <Half team={away} starters={awayStarters} away />
      </div>
      <figcaption className="flex items-center justify-between bg-pitch px-4 py-2 text-xs font-bold uppercase tracking-widest text-white">
        <span className="flex items-center gap-2">
          <span className="h-3 w-3 rounded-sm" style={{ background: home.primary_color }} />
          {home.short_name}
        </span>
        <span className="text-white/60">Titulaires</span>
        <span className="flex items-center gap-2">
          {away.short_name}
          <span className="h-3 w-3 rounded-sm" style={{ background: away.primary_color }} />
        </span>
      </figcaption>
    </figure>
  );
}
