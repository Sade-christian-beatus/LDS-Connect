// Rubriques du site public : menu du haut (avec sous-menus), menu mobile et pied de page.
export type NavLink = { href: string; label: string; desc?: string; icon?: string };
export type NavGroup = { id: string; label: string; items: NavLink[] };
export type NavEntry = NavLink | NavGroup;

// Tracés d'icônes (24×24, trait) partagés par le menu et les onglets du téléphone
export const ICONS = {
  home: "M3 11 12 4l9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1Z",
  calendar: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4",
  live: "M12 12h.01M8.5 8.5a5 5 0 0 0 0 7M15.5 8.5a5 5 0 0 1 0 7M5.6 5.6a9 9 0 0 0 0 12.8M18.4 5.6a9 9 0 0 1 0 12.8",
  results: "M5 4h14v16H5zM9 9h6M9 13h6M9 17h3",
  table: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  stats: "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9Z",
  teams: "M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6Z",
  vote: "M9 12l2 2 4-4M5 4h14v16H5z",
  ticket: "M3 8a2 2 0 0 0 0 4v4h18v-4a2 2 0 0 1 0-4V4H3Zm11-4v12",
  heart: "M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z",
  news: "M4 5h13v14H6a2 2 0 0 1-2-2ZM17 9h3v8a2 2 0 0 1-2 2M8 9h5M8 13h5M8 17h3",
} as const;

export const MENU: NavEntry[] = [
  { href: "/", label: "Accueil", icon: ICONS.home },
  {
    id: "competition",
    label: "Compétition",
    items: [
      { href: "/calendrier", label: "Calendrier des matchs", desc: "Toutes les journées, dates et stades", icon: ICONS.calendar },
      { href: "/direct", label: "Matchs en direct", desc: "Les scores minute par minute", icon: ICONS.live },
      { href: "/resultats", label: "Résultats", desc: "Scores et temps forts de chaque journée", icon: ICONS.results },
      { href: "/classements", label: "Classements", desc: "Poules A et B, qualifiés pour la suite", icon: ICONS.table },
      { href: "/statistiques", label: "Statistiques", desc: "Buteurs, passeurs et course aux trophées", icon: ICONS.stats },
    ],
  },
  { href: "/equipes", label: "Équipes", icon: ICONS.teams },
  {
    id: "extras",
    label: "Extras",
    items: [
      { href: "/votes", label: "Votes", desc: "Élisez l'homme du match et le joueur de la saison", icon: ICONS.vote },
      { href: "/billetterie", label: "Billetterie", desc: "Billets payés par mobile money", icon: ICONS.ticket },
      { href: "/mon-equipe", label: "Mon équipe favorite", desc: "Suivez votre club en un coup d'œil", icon: ICONS.heart },
      { href: "/actualites", label: "Actualités", desc: "Les dernières nouvelles de la Ligue", icon: ICONS.news },
    ],
  },
];

export const isGroup = (e: NavEntry): e is NavGroup => "items" in e;

/** Toutes les pages, à plat (pied de page, menu de secours sans JavaScript). */
export const NAV: NavLink[] = MENU.flatMap((e) => (isGroup(e) ? e.items : [e]));

export const isActive = (pathname: string, href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));
