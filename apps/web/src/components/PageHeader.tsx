import Link from "next/link";
import { PitchLines } from "./Illustrations";

/** En-tête des pages du site public : bandeau vert (tracé du terrain en filigrane), surtitre doré,
 * grand titre, accroche. */
export function PageHeader({ kicker, title, children }: { kicker?: React.ReactNode; title: string; children?: React.ReactNode }) {
  return (
    <header className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#06180d] via-pitch to-lds-green px-6 py-7 text-white shadow-lg sm:px-8 sm:py-9">
      <PitchLines className="text-white/[0.06]" />
      <div aria-hidden className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full border-[26px] border-lds-gold/10" />
      <div aria-hidden className="absolute inset-x-0 bottom-0 flex h-1">
        <span className="flex-1 bg-lds-red" />
        <span className="flex-1 bg-lds-gold" />
        <span className="flex-1 bg-lds-green" />
      </div>
      <div className="relative space-y-1.5">
        {kicker && <p className="text-xs font-bold uppercase tracking-[0.2em] text-lds-gold">{kicker}</p>}
        <h1 className="text-3xl font-black tracking-tight sm:text-5xl">{title}</h1>
        {children && <div className="max-w-3xl text-green-50/90 [&_a]:text-lds-gold!">{children}</div>}
      </div>
    </header>
  );
}

/** Onglets en pastilles (liens), défilables sur téléphone. */
export function Pills({
  items,
  label,
}: {
  items: { href: string; label: string; active: boolean }[];
  label: string;
}) {
  return (
    <nav aria-label={label} className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
      {items.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          aria-current={t.active ? "page" : undefined}
          className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition ${
            t.active ? "bg-pitch text-white shadow dark:bg-lds-green" : "bg-surface text-heading ring-1 ring-line hover:ring-lds-green"
          }`}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
