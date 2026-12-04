"use client";
// « Stories » de la Ligue : une rangée de cercles (en direct, résultats, classement, buteurs,
// trophées, votes, billets) qui ouvrent une visionneuse plein écran, diapositive par diapositive,
// avec avance automatique. Clavier : flèches, Échap ; à l'écran : moitié gauche / droite.
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { TeamRef } from "@/lib/types";
import { TeamBadge } from "../TeamBadge";

export type StorySlide = {
  kicker: string;
  title: string;
  text?: string;
  teams?: [TeamRef | null, TeamRef | null];
  score?: string;
  team?: TeamRef | null;
  big?: string;
  href?: string;
  cta?: string;
};

export type Story = {
  id: string;
  /** Deux lignes au plus, affichées en capitales dans le cercle */
  cover: string;
  label: string;
  tone: "live" | "green" | "gold" | "red" | "night";
  slides: StorySlide[];
};

const TONE: Record<Story["tone"], string> = {
  live: "from-lds-red via-red-700 to-red-950",
  green: "from-lds-green via-green-800 to-pitch",
  gold: "from-amber-400 via-lds-gold to-amber-600 text-pitch",
  red: "from-rose-600 via-lds-red to-red-900",
  night: "from-slate-800 via-pitch to-black",
};
const DURATION = 5500;

function Cover({ story, seen }: { story: Story; seen: boolean }) {
  return (
    <span
      className={`relative flex h-[4.6rem] w-[4.6rem] items-center justify-center rounded-full p-[3px] sm:h-20 sm:w-20 ${
        seen ? "bg-line" : story.tone === "live" ? "bg-gradient-to-tr from-lds-red to-amber-400" : "bg-gradient-to-tr from-lds-gold via-lds-red to-lds-green"
      }`}
    >
      {story.tone === "live" && (
        <span aria-hidden className="absolute -bottom-1 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1 rounded bg-lds-red px-1.5 py-px text-[9px] font-black uppercase tracking-wider text-white ring-2 ring-canvas">
          <span className="h-1.5 w-1.5 rounded-full bg-white motion-safe:animate-pulse" />
          Live
        </span>
      )}
      <span
        className={`flex h-full w-full items-center justify-center rounded-full border-2 border-canvas bg-gradient-to-br px-1.5 text-center ${TONE[story.tone]} ${
          story.tone === "gold" ? "" : "text-white"
        }`}
      >
        <span className="whitespace-pre-line text-[10px] font-black uppercase leading-[1.05] tracking-tight sm:text-[11px]">{story.cover}</span>
      </span>
    </span>
  );
}

function SlideView({ slide, tone }: { slide: StorySlide; tone: Story["tone"] }) {
  const dark = tone !== "gold";
  return (
    <div className={`flex h-full flex-col items-center justify-center gap-5 bg-gradient-to-br px-6 text-center ${TONE[tone]} ${dark ? "text-white" : ""}`}>
      <p className={`text-xs font-bold uppercase tracking-[0.25em] ${dark ? "text-lds-gold" : "text-pitch/80"}`}>{slide.kicker}</p>
      {slide.teams && (
        <div className="flex w-full items-center justify-center gap-4">
          {slide.teams.map((t, i) => (
            <div key={i} className="flex w-28 flex-col items-center gap-2">
              {t ? <TeamBadge team={t} size="xl" /> : <span className="h-24 w-24 rounded-2xl bg-white/10" />}
              <span className="line-clamp-2 text-sm font-bold leading-tight">{t?.name ?? "À déterminer"}</span>
            </div>
          ))}
        </div>
      )}
      {slide.team && !slide.teams && <TeamBadge team={slide.team} size="xl" />}
      {slide.score && <p className="text-6xl font-black tabular-nums">{slide.score}</p>}
      {slide.big && <p className="text-5xl font-black">{slide.big}</p>}
      <h3 className="text-2xl font-black leading-tight">{slide.title}</h3>
      {slide.text && <p className={`max-w-sm text-base ${dark ? "text-white/85" : "text-pitch/85"}`}>{slide.text}</p>}
      {slide.href && (
        <Link
          href={slide.href}
          className={`relative z-20 rounded-full px-6 py-2.5 text-sm font-bold shadow ${dark ? "bg-white text-pitch" : "bg-pitch text-white"}`}
        >
          {slide.cta ?? "Voir"}
        </Link>
      )}
    </div>
  );
}

export function Stories({ stories }: { stories: Story[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const [slide, setSlide] = useState(0);
  const [seen, setSeen] = useState<Set<string>>(new Set());
  const [paused, setPaused] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLElement | null>(null);

  const close = useCallback(() => {
    setOpen(null);
    opener.current?.focus();
  }, []);
  const next = useCallback(() => {
    if (open === null) return;
    if (slide < stories[open].slides.length - 1) setSlide(slide + 1);
    else if (open < stories.length - 1) {
      setOpen(open + 1);
      setSlide(0);
    } else close();
  }, [open, slide, stories, close]);
  const prev = useCallback(() => {
    if (open === null) return;
    if (slide > 0) setSlide(slide - 1);
    else if (open > 0) {
      setOpen(open - 1);
      setSlide(stories[open - 1].slides.length - 1);
    }
  }, [open, slide, stories]);

  useEffect(() => {
    if (open === null) return;
    Promise.resolve().then(() => setSeen((s) => new Set(s).add(stories[open].id)));
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!paused && !reduce) timer.current = setTimeout(next, DURATION);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [open, slide, paused, next, stories]);

  useEffect(() => {
    if (open === null) return;
    closeBtn.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowRight") next();
      if (e.key === "ArrowLeft") prev();
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, close, next, prev]);

  if (stories.length === 0) return null;
  const story = open !== null ? stories[open] : null;

  return (
    <section aria-label="À la une">
      <ul className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1 sm:gap-4">
        {stories.map((s, i) => (
          <li key={s.id} className="shrink-0">
            <button
              type="button"
              onClick={(e) => {
                opener.current = e.currentTarget;
                setOpen(i);
                setSlide(0);
              }}
              className="flex w-[4.9rem] flex-col items-center gap-1.5 sm:w-[5.4rem]"
            >
              <Cover story={s} seen={seen.has(s.id)} />
              <span className="w-full truncate text-center text-xs font-semibold text-muted">{s.label}</span>
            </button>
          </li>
        ))}
      </ul>

      {story && open !== null && (
        <div role="dialog" aria-modal="true" aria-label={story.label} className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm">
          <div className="relative h-[100dvh] w-full overflow-hidden sm:h-[min(88vh,760px)] sm:w-[min(430px,92vw)] sm:rounded-3xl">
            <div className="absolute inset-x-3 top-3 z-20 flex gap-1" aria-hidden>
              {story.slides.map((_, i) => (
                <span key={i} className="h-1 flex-1 overflow-hidden rounded-full bg-white/30">
                  <span
                    key={`${open}-${slide}-${i}`}
                    className="block h-full bg-white"
                    style={
                      i < slide
                        ? { width: "100%" }
                        : i === slide
                          ? { width: "100%", transformOrigin: "left", animation: `story-progress ${DURATION}ms linear both`, animationPlayState: paused ? "paused" : "running" }
                          : { width: "0%" }
                    }
                  />
                </span>
              ))}
            </div>
            <div className="absolute inset-x-3 top-6 z-20 flex items-center justify-between text-white">
              <p className="text-sm font-bold drop-shadow">
                {story.label} <span className="font-normal opacity-80">· {slide + 1}/{story.slides.length}</span>
              </p>
              <div className="flex gap-1">
                <button type="button" onClick={() => setPaused((p) => !p)} className="rounded-full px-2 py-1 text-sm font-bold hover:bg-white/15" aria-label={paused ? "Reprendre" : "Pause"}>
                  {paused ? "▶" : "❚❚"}
                </button>
                <button ref={closeBtn} type="button" onClick={close} className="rounded-full px-2 py-1 text-lg leading-none hover:bg-white/15" aria-label="Fermer">
                  ✕
                </button>
              </div>
            </div>
            <div aria-live="polite" className="h-full">
              <SlideView slide={story.slides[slide]} tone={story.tone} />
            </div>
            <button type="button" onClick={prev} className="absolute inset-y-16 left-0 z-10 w-1/3" aria-label="Précédent" />
            <button type="button" onClick={next} className="absolute bottom-24 right-0 top-16 z-10 w-1/3" aria-label="Suivant" />
          </div>
        </div>
      )}
    </section>
  );
}
