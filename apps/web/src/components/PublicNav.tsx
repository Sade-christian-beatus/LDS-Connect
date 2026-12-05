"use client";
// Navigation du site public :
// - ordinateur : menu du haut, « Compétition » et « Extras » s'ouvrent en sous-menus ;
// - tablette et téléphone : bouton « Menu » qui déplie toutes les rubriques ;
// - téléphone : barre d'onglets en bas pour l'essentiel.
// Sous-menus en « disclosure » (bouton + liste de liens) : simples au clavier et au lecteur d'écran.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { ICONS, isActive, isGroup, MENU, type NavGroup, type NavLink } from "@/lib/public-nav";

function Icon({ d, className = "h-5 w-5" }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" strokeLinecap="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg viewBox="0 0 20 20" className={`h-4 w-4 transition ${open ? "rotate-180" : ""}`} fill="currentColor" aria-hidden>
      <path d="M5.2 7.5a.75.75 0 0 1 1.06 0L10 11.2l3.74-3.7a.75.75 0 1 1 1.06 1.06l-4.27 4.24a.75.75 0 0 1-1.06 0L5.2 8.56a.75.75 0 0 1 0-1.06Z" />
    </svg>
  );
}

/** Ferme au clic à l'extérieur et à la touche Échap. */
function useDismiss(ref: React.RefObject<HTMLElement | null>, open: boolean, close: () => void) {
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && close();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [ref, open, close]);
}

const PILL = "flex items-center gap-1 whitespace-nowrap rounded-full px-3.5 py-2 font-semibold transition";
const pill = (on: boolean) => `${PILL} ${on ? "bg-white text-pitch" : "text-white/85 hover:bg-white/10 hover:text-white"}`;

function Dropdown({ group, pathname }: { group: NavGroup; pathname: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLLIElement>(null);
  const panel = useId();
  const close = () => setOpen(false);
  useDismiss(ref, open, close);
  // Une page ouverte depuis le sous-menu le referme
  const [seen, setSeen] = useState(pathname);
  if (seen !== pathname) {
    setSeen(pathname);
    setOpen(false);
  }
  const on = group.items.some((i) => isActive(pathname, i.href));
  return (
    <li ref={ref} className="relative">
      <button type="button" aria-expanded={open} aria-controls={panel} onClick={() => setOpen((o) => !o)} className={pill(on)}>
        {group.label}
        <Chevron open={open} />
      </button>
      <div
        id={panel}
        hidden={!open}
        className="absolute left-1/2 top-full z-30 mt-3 w-[22rem] -translate-x-1/2 rounded-2xl bg-surface p-2 text-ink shadow-2xl ring-1 ring-black/10"
      >
        <span aria-hidden className="absolute -top-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 bg-surface ring-1 ring-black/5" />
        <ul className="relative">
          {group.items.map((i) => (
            <li key={i.href}>
              <MenuItem item={i} on={isActive(pathname, i.href)} />
            </li>
          ))}
        </ul>
      </div>
    </li>
  );
}

function MenuItem({ item, on }: { item: NavLink; on: boolean }) {
  return (
    <Link
      href={item.href}
      aria-current={on ? "page" : undefined}
      className={`flex gap-3 rounded-xl px-3 py-2.5 transition hover:bg-soft ${item.desc ? "items-start" : "items-center"} ${on ? "bg-soft" : ""}`}
    >
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${on ? "bg-lds-green text-white" : "bg-lds-green/10 text-lds-green dark:text-green-300"}`}>
        {item.icon && <Icon d={item.icon} />}
      </span>
      <span className="min-w-0">
        <span className="block font-bold leading-tight text-heading">{item.label}</span>
        {item.desc && <span className="mt-0.5 block text-xs leading-snug text-subtle">{item.desc}</span>}
      </span>
    </Link>
  );
}

/** Menu du haut (grand écran). */
export function TopNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Navigation principale" className="text-sm">
      <ul className="flex items-center gap-1">
        {MENU.map((e) =>
          isGroup(e) ? (
            <Dropdown key={e.id} group={e} pathname={pathname} />
          ) : (
            <li key={e.href}>
              <Link href={e.href} aria-current={isActive(pathname, e.href) ? "page" : undefined} className={pill(isActive(pathname, e.href))}>
                {e.label}
              </Link>
            </li>
          ),
        )}
      </ul>
    </nav>
  );
}

/** Bouton « Menu » et rubriques dépliées (tablette et téléphone). */
export function MobileMenu() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const panel = useId();
  const close = () => setOpen(false);
  useDismiss(ref, open, close);
  const [seen, setSeen] = useState(pathname);
  if (seen !== pathname) {
    setSeen(pathname);
    setOpen(false);
  }
  return (
    <div ref={ref}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panel}
        onClick={() => setOpen((o) => !o)}
        className="flex h-9 items-center gap-1.5 rounded-full bg-white/10 px-3 text-sm font-semibold text-white hover:bg-white/20"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
          {open ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
        </svg>
        Menu
      </button>
      <nav
        id={panel}
        hidden={!open}
        aria-label="Navigation principale"
        className="absolute inset-x-0 top-full max-h-[calc(100dvh-4rem)] overflow-y-auto border-t border-white/10 bg-surface text-ink shadow-2xl"
      >
        {/* Même ordre que le menu du haut : Accueil, Compétition, Équipes, Extras */}
        <div className="mx-auto max-w-3xl space-y-3 px-4 pb-28 pt-4 md:pb-6">
          {MENU.map((e) =>
            isGroup(e) ? (
              <section key={e.id} aria-labelledby={`${panel}-${e.id}`}>
                <h2 id={`${panel}-${e.id}`} className="mb-1 mt-2 px-3 text-[11px] font-bold uppercase tracking-[0.2em] text-lds-red">
                  {e.label}
                </h2>
                <ul className="sm:grid sm:grid-cols-2">
                  {e.items.map((i) => (
                    <li key={i.href}>
                      <MenuItem item={i} on={isActive(pathname, i.href)} />
                    </li>
                  ))}
                </ul>
              </section>
            ) : (
              <MenuItem key={e.href} item={e} on={isActive(pathname, e.href)} />
            ),
          )}
        </div>
      </nav>
    </div>
  );
}

const TABS = [
  { href: "/", label: "Accueil", d: ICONS.home },
  { href: "/calendrier", label: "Matchs", d: ICONS.calendar },
  { href: "/direct", label: "Direct", d: ICONS.live },
  { href: "/classements", label: "Classement", d: ICONS.table },
  { href: "/billetterie", label: "Billets", d: ICONS.ticket },
];

export function BottomTabs() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Onglets"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden print:hidden"
    >
      <ul className="grid grid-cols-5">
        {TABS.map((t) => {
          const on = isActive(pathname, t.href) || (t.href === "/calendrier" && pathname.startsWith("/resultats"));
          return (
            <li key={t.href}>
              <Link
                href={t.href}
                aria-current={on ? "page" : undefined}
                className={`flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${on ? "text-lds-green dark:text-green-300" : "text-subtle"}`}
              >
                <Icon d={t.d} className="h-6 w-6" />
                {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
