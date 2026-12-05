import Link from "next/link";
import { LEGAL_LINKS } from "@/components/LegalPage";
import { LeagueFacts } from "@/components/SeasonFacts";
import { Suspense } from "react";
import { BrandLogo } from "@/components/BrandLogo";
import { ListenButton } from "@/components/ListenButton";
import { SkipLink } from "@/components/SkipLink";
import { BottomTabs, MobileMenu, TopNav } from "@/components/PublicNav";
import { PitchLines } from "@/components/Illustrations";
import { ThemeToggle } from "@/components/ThemeToggle";
import { isGroup, MENU } from "@/lib/public-nav";
import { apiGet } from "@/lib/server-api";
import { THEME_SCRIPT } from "@/lib/theme";

async function BrandSlot({ size = "md" }: { size?: "md" | "lg" }) {
  const brand = await apiGet<{ logo_url: string | null }>("/brand").catch(() => null);
  return <BrandLogo logoUrl={brand?.logo_url} size={size} alt="" />;
}

function Brand() {
  return (
    <Link href="/" className="flex items-center gap-3">
      <Suspense fallback={<BrandLogo alt="" />}>
        <BrandSlot />
      </Suspense>
      <span className="leading-tight">
        <span className="block text-[11px] font-semibold uppercase tracking-[0.2em] text-lds-gold">LDS Connect</span>
        <span className="block text-base font-black tracking-tight sm:text-lg">Ligue de la Souveraineté</span>
        <span className="sr-only">, page d&apos;accueil</span>
      </span>
    </Link>
  );
}

const ICON = "flex h-9 w-9 items-center justify-center rounded-full text-white/90 hover:bg-white/10";

/** Menu affiché le temps du chargement (et sans JavaScript) : rubriques principales. */
function StaticNav() {
  return (
    <nav aria-label="Navigation principale" className="flex gap-1 text-sm">
      {MENU.map((e) => {
        const href = isGroup(e) ? e.items[0].href : e.href;
        return (
          <Link key={e.label} href={href} className="whitespace-nowrap rounded-full px-3.5 py-2 font-semibold text-white/85">
            {e.label}
          </Link>
        );
      })}
    </nav>
  );
}

function FooterColumn({ title, links }: { title: string; links: { href: string; label: string }[] }) {
  return (
    <div>
      <h2 className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-lds-gold">{title}</h2>
      <ul className="space-y-2">
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="text-green-50/80 transition hover:text-white hover:underline">
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  const competition = MENU.filter(isGroup).find((g) => g.id === "competition")!.items;
  const extras = MENU.filter(isGroup).find((g) => g.id === "extras")!.items;
  return (
    <div className="theme-public min-h-screen bg-canvas text-ink">
      <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      <SkipLink />
      <header className="sticky top-0 z-20 bg-pitch text-white shadow-lg print:hidden">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5">
          <Brand />
          {/* Grand écran : menu à sous-menus sur la ligne du logo */}
          <div className="hidden min-w-0 flex-1 justify-center xl:flex">
            <Suspense fallback={<StaticNav />}>
              <TopNav />
            </Suspense>
          </div>
          <div className="flex shrink-0 items-center gap-0.5">
            <ListenButton />
            <ThemeToggle />
            <Link href="/billets" aria-label="Mes billets" title="Mes billets" className={ICON}>
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden>
                <path d="M3 8a2 2 0 0 0 0 4v4h18v-4a2 2 0 0 1 0-4V4H3Zm11-4v12" />
              </svg>
            </Link>
            <div className="ml-1 xl:hidden">
              <Suspense>
                <MobileMenu />
              </Suspense>
            </div>
          </div>
        </div>
      </header>

      <main id="contenu" tabIndex={-1} className="mx-auto max-w-7xl space-y-8 px-4 py-6 pb-28 md:pb-10">{children}</main>

      <footer className="relative overflow-hidden bg-pitch pb-24 text-sm text-green-50/80 md:pb-0 print:hidden">
        <PitchLines className="text-white/[0.04]" />
        <div className="relative mx-auto max-w-7xl px-4">
          {/* Appel à l'action */}
          <div className="flex flex-col items-start justify-between gap-4 border-b border-white/10 py-8 md:flex-row md:items-center">
            <div className="flex items-center gap-4">
              <Suspense fallback={<BrandLogo size="lg" alt="" />}>
                <BrandSlot size="lg" />
              </Suspense>
              <div>
                <p className="text-xl font-black text-white">Ligue de la Souveraineté</p>
                <p className="text-xs leading-relaxed text-green-50/70">
                  <LeagueFacts /> du Burkina Faso.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href="/billetterie" className="rounded-full bg-lds-gold px-5 py-2.5 font-bold text-pitch shadow hover:brightness-105">
                Acheter des billets
              </Link>
              <Link href="/votes" className="rounded-full border border-white/25 px-5 py-2.5 font-semibold text-white hover:bg-white/10">
                Voter
              </Link>
            </div>
          </div>
          {/* Plan du site */}
          <div className="grid grid-cols-2 gap-8 py-8 md:grid-cols-4">
            <FooterColumn title="Compétition" links={competition} />
            <FooterColumn title="Extras" links={[{ href: "/equipes", label: "Les 20 équipes" }, ...extras]} />
            <FooterColumn
              title="Espaces"
              links={[
                { href: "/billets", label: "Mes billets" },
                { href: "/partenaires", label: "Devenir partenaire" },
                { href: "/connexion", label: "Espace officiels" },
              ]}
            />
            <FooterColumn title="Informations" links={LEGAL_LINKS} />
          </div>
          <div className="flex flex-col gap-2 border-t border-white/10 py-5 text-xs text-green-50/60 md:flex-row md:items-center md:justify-between">
            <p>© Ligue de la Souveraineté · LDS Connect</p>
            <p className="max-w-xl md:text-right">
              Joueurs présentés par leur nom d&apos;usage, leur poste et leur âge seulement : la compétition compte des mineurs.
            </p>
          </div>
        </div>
      </footer>
      <Suspense>
        <BottomTabs />
      </Suspense>
    </div>
  );
}
