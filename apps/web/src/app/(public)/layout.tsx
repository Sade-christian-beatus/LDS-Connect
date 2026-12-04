import Link from "next/link";
import { LEGAL_LINKS } from "@/components/LegalPage";
import { LeagueFacts } from "@/components/SeasonFacts";
import { Suspense } from "react";
import { BrandLogo } from "@/components/BrandLogo";
import { ListenButton } from "@/components/ListenButton";
import { SkipLink } from "@/components/SkipLink";
import { BottomTabs, TopNav } from "@/components/PublicNav";
import { ThemeToggle } from "@/components/ThemeToggle";
import { NAV } from "@/lib/public-nav";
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

function StaticNav() {
  return (
    <nav aria-label="Navigation principale" className="flex gap-1 overflow-hidden text-sm">
      {NAV.map((n) => (
        <Link key={n.href} href={n.href} className="whitespace-nowrap rounded-full px-3 py-1.5 text-white/85">
          {n.label}
        </Link>
      ))}
    </nav>
  );
}

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="theme-public min-h-screen bg-canvas text-ink">
      <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      <SkipLink />
      <header className="sticky top-0 z-20 bg-pitch text-white shadow-lg print:hidden">
        <div aria-hidden className="flex h-1">
          <span className="flex-1 bg-lds-red" />
          <span className="flex-1 bg-lds-gold" />
          <span className="flex-1 bg-lds-green" />
        </div>
        <div className="mx-auto max-w-7xl px-4">
          <div className="flex items-center justify-between gap-3 py-2.5">
            <Brand />
            {/* Grand écran : le menu tient sur la même ligne que le logo et les icônes */}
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
              <Link href="/connexion" aria-label="Mon compte : espace des officiels" title="Mon compte" className="ml-1 flex h-9 w-9 items-center justify-center rounded-full bg-white text-pitch hover:bg-lds-gold">
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
                  <circle cx="12" cy="8" r="4" />
                  <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
                </svg>
              </Link>
            </div>
          </div>
          <div className="pb-2.5 xl:hidden">
            <Suspense fallback={<StaticNav />}>
              <TopNav />
            </Suspense>
          </div>
        </div>
      </header>

      <main id="contenu" tabIndex={-1} className="mx-auto max-w-7xl space-y-8 px-4 py-6 pb-28 md:pb-10">{children}</main>

      <footer className="bg-pitch pb-24 text-green-100/80 md:pb-0 print:hidden">
        <div className="mx-auto grid max-w-7xl gap-6 px-4 py-8 text-sm sm:grid-cols-3">
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <Suspense fallback={<BrandLogo size="lg" alt="" />}>
                <BrandSlot size="lg" />
              </Suspense>
              <p className="font-black text-white">Ligue de la Souveraineté</p>
            </div>
            <p className="text-xs leading-relaxed">
              <LeagueFacts /> du Burkina Faso. Données des joueurs limitées (nom d&apos;usage, poste, âge) : la compétition
              compte des joueurs mineurs.
            </p>
          </div>
          <ul className="grid grid-cols-2 gap-1">
            {NAV.map((n) => (
              <li key={n.href}>
                <Link href={n.href} className="hover:text-white hover:underline">
                  {n.label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="space-y-2 sm:text-right">
            <Link href="/billets" className="block hover:text-white hover:underline">
              Mes billets
            </Link>
            <Link href="/connexion" className="block hover:text-white hover:underline">
              Espace officiels
            </Link>
            <p className="text-xs">LDS Connect — plateforme de la Ligue de la Souveraineté.</p>
            <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs sm:justify-end">
              {LEGAL_LINKS.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="hover:text-white hover:underline">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div aria-hidden className="flex h-1">
          <span className="flex-1 bg-lds-red" />
          <span className="flex-1 bg-lds-gold" />
          <span className="flex-1 bg-lds-green" />
        </div>
      </footer>
      <Suspense>
        <BottomTabs />
      </Suspense>
    </div>
  );
}
