import type { Metadata } from "next";
import { PageHeader } from "@/components/PageHeader";

export const metadata: Metadata = { title: "Devenir partenaire" };

const OFFERS = [
  { title: "Partenaire principal", text: "Bandeau sur l'accueil, logo sur chaque billet numérique et dans les SMS de confirmation.", tag: "Saison" },
  { title: "Parrainage d'un trophée", text: "« Trophée du meilleur buteur présenté par… » sur la course aux trophées et la remise du prix.", tag: "Saison" },
  { title: "« Match présenté par… »", text: "Votre marque sur la page du match, la page d'achat et les billets d'une rencontre.", tag: "Un match" },
  { title: "Partenaire numérique officiel", text: "Exclusivité télécom et mobile money : billetterie, votes par SMS, visibilité sur tout le site.", tag: "Saison" },
  { title: "Parrainage des votes", text: "Homme du match, but de la journée, meilleur joueur : votre marque sur chaque vote du public.", tag: "Saison" },
  { title: "Bandeau Classements ou Statistiques", text: "Les pages les plus consultées après chaque journée.", tag: "Un mois" },
];

export default function PartenairesPage() {
  return (
    <div className="space-y-6">
      <PageHeader kicker="Espace partenaire" title="Associez votre marque à la Ligue de la Souveraineté">
        Vingt équipes, dix-sept régions, des milliers de supporters sur leur téléphone chaque journée. Les partenaires
        sont choisis par la Ligue ; leurs messages ne suivent pas les visiteurs et n&apos;apparaissent jamais sur les
        fiches des joueurs mineurs.
      </PageHeader>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {OFFERS.map((o) => (
          <li key={o.title} className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-5 shadow-sm">
            <span className="self-start rounded-full bg-soft px-2.5 py-0.5 text-xs font-bold text-muted">{o.tag}</span>
            <h2 className="text-lg font-black text-heading">{o.title}</h2>
            <p className="text-sm text-muted">{o.text}</p>
          </li>
        ))}
      </ul>
      <p className="rounded-2xl bg-pitch p-5 text-white">
        <strong className="text-lds-gold">Contact :</strong> Direction Exécutive de la Ligue de la Souveraineté · [adresse électronique] ·
        [téléphone]
      </p>
    </div>
  );
}
