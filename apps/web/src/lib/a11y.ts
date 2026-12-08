// Textes pour les lecteurs d'écran : ce que l'œil comprend d'un coup (« 1–0 66' », « V V N »),
// écrit en toutes lettres pour être lu à voix haute.
import { formatDate, formatTime, PHASE_LABEL } from "./format";
import type { Match } from "./types";

const minute = (n: number) => (n === 1 ? "1re minute" : `${n}e minute`);

/** Minute d'un événement : « 45e minute », « 90e minute plus 3 ». */
export function minuteSpeech(n: number, added?: number | null): string {
  return added ? `${minute(n)} plus ${added}` : minute(n);
}

/** Heure telle qu'elle se dit : « 15 heures », « 17 heures 30 ». */
export function timeSpeech(iso: string | null | undefined): string {
  const t = formatTime(iso);
  const m = /^(\d{1,2}):(\d{2})$/.exec(t);
  if (!m) return "";
  const h = Number(m[1]);
  return `${h} heure${h > 1 ? "s" : ""}${m[2] === "00" ? "" : ` ${Number(m[2])}`}`;
}

/** Un match en une phrase, pour la lecture à voix haute : les deux équipes, le score ou
 * l'horaire, l'étape. Évite de lire « équipe », « score », « équipe » en trois morceaux.
 * - « En direct, 35e minute : Dozo Sport 1, Mouhoun Sennatantola 0. »
 * - « Vinnim du Kadiogo 4, GulmuSport 3, match terminé. »
 * - « Royal Sport du Nakambé contre Vinnim du Kadiogo, à 15 heures, journée 4. » */
export function matchSpeech(
  m: Pick<Match, "status" | "home" | "away" | "home_score" | "away_score" | "home_penalties" | "away_penalties" | "live_minute" | "kickoff_at" | "phase" | "round_number">,
  opts: { date?: boolean } = {},
): string {
  const home = m.home?.name ?? "équipe à déterminer";
  const away = m.away?.name ?? "équipe à déterminer";
  const stage = m.phase === "group" ? `journée ${m.round_number}` : PHASE_LABEL[m.phase] ?? "";
  if (m.status === "live") return `En direct, ${minute(m.live_minute ?? 0)} : ${home} ${m.home_score ?? 0}, ${away} ${m.away_score ?? 0}.`;
  if (m.status === "finished") {
    const tab = m.home_penalties != null ? `, ${m.home_penalties} à ${m.away_penalties} aux tirs au but` : "";
    return `${home} ${m.home_score ?? 0}, ${away} ${m.away_score ?? 0}, match terminé${tab}.`;
  }
  const when = [opts.date && m.kickoff_at ? formatDate(m.kickoff_at).toLowerCase() : "", m.kickoff_at ? `à ${timeSpeech(m.kickoff_at)}` : "horaire à définir"]
    .filter(Boolean)
    .join(" ");
  const status = m.status === "postponed" ? ", match reporté" : m.status === "cancelled" ? ", match annulé" : "";
  return `${home} contre ${away}, ${when}, ${stage}${status}.`;
}

/** Score d'un match, tel qu'il doit être lu : « 1 à 0, en direct, 66e minute ». */
export function scoreSpeech(m: Pick<Match, "status" | "home_score" | "away_score" | "home_penalties" | "away_penalties" | "live_minute">): string {
  const score = `${m.home_score ?? 0} à ${m.away_score ?? 0}`;
  if (m.status === "live") return `${score}, en direct, ${minute(m.live_minute ?? 0)}`;
  if (m.status === "finished") {
    const tab = m.home_penalties != null ? `, tirs au but ${m.home_penalties} à ${m.away_penalties}` : "";
    return `${score}, terminé${tab}`;
  }
  return "";
}

/** Annonce d'un but en direct : « But ! Équipe A 2, Équipe B 1, 67e minute. » */
export function goalSpeech(m: Match): string {
  const home = m.home?.name ?? "Équipe à domicile";
  const away = m.away?.name ?? "Équipe à l'extérieur";
  return `But ! ${home} ${m.home_score ?? 0}, ${away} ${m.away_score ?? 0}, ${minute(m.live_minute ?? 0)}.`;
}

const FORM: Record<string, string> = { V: "victoire", N: "nul", D: "défaite", W: "victoire", L: "défaite" };
/** Forme récente : « V N D » devient « victoire, nul, défaite ». */
export function formSpeech(results: string[]): string {
  return results.map((r) => FORM[r] ?? r).join(", ");
}
