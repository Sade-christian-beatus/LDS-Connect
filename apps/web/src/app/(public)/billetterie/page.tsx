import { EmptyState } from "@/components/Illustrations";
import { MatchPoster } from "@/components/MatchPoster";
import { SectionTitle } from "@/components/SectionTitle";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeader } from "@/components/PageHeader";
import { apiGet } from "@/lib/server-api";
import type { MatchTickets } from "@/lib/types";

export const metadata: Metadata = { title: "Billetterie" };

export default function BilletteriePage() {
  return (
    <>
      <PageHeader kicker="Mobile money" title="Billetterie">
        Achetez vos billets en ligne et payez par mobile money. Le billet s&apos;affiche sur votre téléphone : présentez le QR code à
        l&apos;entrée du stade, même sans connexion.{" "}
        <Link href="/billets" className="font-semibold text-lds-green underline dark:text-green-300">
          Retrouver mes billets
        </Link>
      </PageHeader>
      <ul className="grid gap-3 text-sm sm:grid-cols-3" aria-label="Comment ça marche">
        {[
          ["1", "Choisissez votre match", "et votre catégorie de place."],
          ["2", "Payez par mobile money", "et recevez la confirmation par SMS."],
          ["3", "Présentez le QR code", "à l'entrée du stade, même sans réseau."],
        ].map(([n, t, d]) => (
          <li key={n} className="flex items-start gap-3 rounded-2xl border border-line bg-surface p-4 shadow-sm">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-lds-gold font-black text-pitch">{n}</span>
            <span>
              <span className="block font-bold">{t}</span>
              <span className="text-muted">{d}</span>
            </span>
          </li>
        ))}
      </ul>
      <Suspense fallback={<p className="text-subtle">Chargement des matchs…</p>}>
        <OnSale />
      </Suspense>
    </>
  );
}

async function OnSale() {
  const list = await apiGet<MatchTickets[]>("/tickets/matches");
  if (list.length === 0) {
    return (
      <EmptyState title="Aucun billet en vente pour le moment">Revenez avant les prochains matchs !</EmptyState>
    );
  }
  const [first, ...rest] = list;
  return (
    <>
      <section aria-labelledby="affiche">
        <SectionTitle id="affiche" bar="bg-lds-gold">
          À l&apos;affiche
        </SectionTitle>
        <MatchPoster item={first} featured />
      </section>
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
