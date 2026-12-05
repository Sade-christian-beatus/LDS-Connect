// Billetterie : mode d'emploi, matchs en vente (filtre par ville), « Mes billets » et questions
// fréquentes. Paiement par mobile money ; le billet s'affiche hors connexion.
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState } from "@/components/Illustrations";
import { MatchPoster } from "@/components/MatchPoster";
import { PageHeader, Pills } from "@/components/PageHeader";
import { SectionTitle } from "@/components/SectionTitle";
import { apiGet } from "@/lib/server-api";
import type { MatchTickets } from "@/lib/types";

export const metadata: Metadata = { title: "Billetterie" };

const STEPS = [
  { t: "Choisissez votre match", d: "et votre catégorie de place.", icon: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4" },
  { t: "Payez par mobile money", d: "et recevez la confirmation par SMS.", icon: "M7 3h10v18H7zM11 18h2" },
  { t: "Présentez le QR code", d: "à l'entrée du stade, même sans réseau.", icon: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM14 18h2" },
];

const FAQ = [
  ["Comment retrouver mes billets ?", "Ils restent sur le téléphone qui a servi à l'achat, dans « Mes billets », même sans connexion. Le SMS de confirmation contient aussi le lien."],
  ["Faut-il imprimer le billet ?", "Non : le QR code s'affiche sur l'écran. Une capture d'écran ou une impression fonctionnent aussi."],
  ["Le paiement a échoué, que faire ?", "Aucun billet n'est émis sans paiement confirmé : vous pouvez simplement recommencer. Rien n'est débité deux fois."],
  ["Puis-je céder ou me faire rembourser un billet ?", "Chaque billet n'entre qu'une seule fois. Les cas de remboursement (match reporté ou annulé) sont décrits dans les conditions de vente."],
] as const;

export default function BilletteriePage({ searchParams }: PageProps<"/billetterie">) {
  return (
    <>
      <PageHeader kicker="Mobile money" title="Billetterie">
        Achetez vos billets en ligne, payez par mobile money et entrez au stade avec le QR code affiché sur votre téléphone.
      </PageHeader>
      <ol aria-label="Comment ça marche" className="relative grid gap-3 sm:grid-cols-3">
        {STEPS.map((s, i) => (
          <li key={s.t} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-4 shadow-sm">
            <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-lds-gold/20 text-amber-700 dark:text-lds-gold">
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d={s.icon} />
              </svg>
              <span aria-hidden className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-lds-gold text-[11px] font-black text-pitch">
                {i + 1}
              </span>
            </span>
            <span className="text-sm">
              <span className="block font-bold text-heading">{s.t}</span>
              <span className="text-muted">{s.d}</span>
            </span>
          </li>
        ))}
      </ol>
      <Suspense fallback={<p className="text-subtle">Chargement des matchs…</p>}>
        <OnSale searchParams={searchParams} />
      </Suspense>
      <div className="grid gap-6 lg:grid-cols-[1fr_1.6fr]">
        <section aria-labelledby="mes-billets" className="relative overflow-hidden rounded-3xl bg-pitch p-6 text-white shadow-lg">
          <svg aria-hidden viewBox="0 0 24 24" className="absolute -bottom-6 -right-6 h-40 w-40 -rotate-12 text-white/10" fill="currentColor">
            <path d="M3 8a2 2 0 0 0 0 4v4h18v-4a2 2 0 0 1 0-4V4H3Z" />
          </svg>
          <h2 id="mes-billets" className="relative text-2xl font-black">
            Mes billets
          </h2>
          <p className="relative mt-2 text-green-50/85">Vos billets achetés sur ce téléphone, prêts à être scannés, même hors connexion.</p>
          <ul className="relative mt-4 space-y-1.5 text-sm text-green-50/90">
            {["QR code lisible sans réseau", "Un billet par personne, entrée unique", "Lien de secours reçu par SMS"].map((x) => (
              <li key={x} className="flex items-center gap-2">
                <span aria-hidden className="flex h-5 w-5 items-center justify-center rounded-full bg-lds-gold/20 text-xs font-black text-lds-gold">
                  ✓
                </span>
                {x}
              </li>
            ))}
          </ul>
          <Link href="/billets" className="relative mt-5 inline-block rounded-full bg-lds-gold px-5 py-2.5 font-bold text-pitch hover:brightness-105">
            Retrouver mes billets →
          </Link>
        </section>
        <section aria-labelledby="questions">
          <SectionTitle id="questions" bar="bg-lds-green">
            Questions fréquentes
          </SectionTitle>
          <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface shadow-sm">
            {FAQ.map(([q, a]) => (
              <details key={q} className="group px-5 py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-bold text-heading">
                  {q}
                  <span aria-hidden className="text-xl leading-none text-subtle transition group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="mt-2 text-sm text-muted">
                  {a}
                  {q.startsWith("Puis-je") && (
                    <>
                      {" "}
                      <Link href="/conditions-de-vente" className="font-semibold text-lds-green underline dark:text-green-300">
                        Conditions de vente
                      </Link>
                    </>
                  )}
                </p>
              </details>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}

async function OnSale({ searchParams }: { searchParams: PageProps<"/billetterie">["searchParams"] }) {
  const [sp, list] = await Promise.all([searchParams, apiGet<MatchTickets[]>("/tickets/matches")]);
  if (list.length === 0) {
    return <EmptyState title="Aucun billet en vente pour le moment">Revenez avant les prochains matchs !</EmptyState>;
  }
  const cities = [...new Set(list.map((x) => x.match.venue?.city).filter((c): c is string => Boolean(c)))].sort((a, b) => a.localeCompare(b, "fr"));
  const city = typeof sp.ville === "string" && cities.includes(sp.ville) ? sp.ville : null;
  const shown = city ? list.filter((x) => x.match.venue?.city === city) : list;
  const [first, ...rest] = shown;
  return (
    <>
      {cities.length > 1 && (
        <Pills
          label="Filtrer par ville"
          items={[
            { href: "/billetterie", label: "Toutes les villes", active: !city },
            ...cities.map((c) => ({ href: `/billetterie?ville=${encodeURIComponent(c)}`, label: c, active: c === city })),
          ]}
        />
      )}
      {first && (
        <section aria-labelledby="affiche">
          <SectionTitle id="affiche" bar="bg-lds-gold">
            À l&apos;affiche
          </SectionTitle>
          <MatchPoster item={first} featured />
        </section>
      )}
      {rest.length > 0 && (
        <section aria-labelledby="en-vente">
          <SectionTitle id="en-vente">Tous les matchs en vente</SectionTitle>
          <ul className="grid gap-4 md:grid-cols-2">
            {rest.map((it) => (
              <li key={it.match.id}>
                <MatchPoster item={it} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
