// Bandeau des partenaires (pied de l'accueil). Emplacements de démonstration : aucun logo de
// marque n'est dans le dépôt ; les vrais partenaires seront ajoutés par la Ligue.
import Link from "next/link";

const SLOTS = [
  { role: "Partenaire principal", hint: "Votre logo ici" },
  { role: "Partenaire télécom", hint: "Mobile money · SMS" },
  { role: "Partenaire média", hint: "Radio · Télévision" },
  { role: "Équipementier", hint: "Maillots officiels" },
  { role: "Partenaire institutionnel", hint: "Ministère · Région" },
  { role: "Partenaire du trophée", hint: "Meilleur buteur" },
];

function Tile({ role, hint }: { role: string; hint: string }) {
  return (
    <li className="flex h-20 w-48 shrink-0 flex-col items-center justify-center rounded-xl border border-dashed border-line bg-surface px-3 text-center">
      <span className="text-[11px] font-bold uppercase tracking-widest text-lds-red">{role}</span>
      <span className="mt-1 text-sm font-semibold text-muted">{hint}</span>
    </li>
  );
}

export function Partners() {
  return (
    <section aria-labelledby="partenaires" className="space-y-3">
      <div className="flex items-end justify-between gap-3">
        <h2 id="partenaires" className="flex items-center gap-2 text-xl font-black tracking-tight text-heading">
          <span aria-hidden className="h-5 w-1.5 rounded-full bg-lds-gold" />
          Ils soutiennent la Ligue
        </h2>
        <Link href="/partenaires" className="text-sm font-semibold text-lds-green hover:underline dark:text-green-300">
          Devenir partenaire →
        </Link>
      </div>
      <div className="relative overflow-hidden rounded-2xl bg-soft py-3 [mask-image:linear-gradient(90deg,transparent,#000_6%,#000_94%,transparent)]">
        {/* Liste en double pour un défilement continu ; la copie est cachée aux lecteurs d'écran */}
        <div className="flex w-max gap-3 motion-safe:[animation:marquee_40s_linear_infinite] hover:[animation-play-state:paused]">
          <ul className="flex gap-3">
            {SLOTS.map((s) => (
              <Tile key={s.role} {...s} />
            ))}
          </ul>
          <ul className="flex gap-3" aria-hidden>
            {SLOTS.map((s) => (
              <Tile key={`b-${s.role}`} {...s} />
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
