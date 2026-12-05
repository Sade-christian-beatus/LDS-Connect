import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/PageHeader";
import { SeasonName } from "@/components/SeasonFacts";
import { apiGet } from "@/lib/server-api";
import type { PublicTeam } from "@/lib/types";
import { FavoriteTeam } from "./favorite-team";

export const metadata: Metadata = { title: "Mon équipe favorite" };

export default function MonEquipePage() {
  return (
    <>
      <PageHeader kicker={<SeasonName />} title="Mon équipe favorite">
        Choisissez votre club : son prochain match, ses résultats et son classement vous attendent ici. Votre choix reste
        sur cet appareil, sans compte.
      </PageHeader>
      <Suspense fallback={<div className="h-48 animate-pulse rounded-2xl bg-soft" aria-label="Chargement…" />}>
        <Teams />
      </Suspense>
    </>
  );
}

async function Teams() {
  const teams = await apiGet<PublicTeam[]>("/teams");
  return <FavoriteTeam teams={[...teams].sort((a, b) => a.name.localeCompare(b.name, "fr"))} />;
}
