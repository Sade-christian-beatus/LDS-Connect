// Titre de section des pages publiques : barre de couleur et lien « tout voir » facultatif.
import Link from "next/link";

export function SectionTitle({
  children,
  href,
  more,
  id,
  bar = "bg-lds-red",
}: {
  children: React.ReactNode;
  href?: string;
  more?: string;
  id?: string;
  bar?: string;
}) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3">
      <h2 id={id} className="flex items-center gap-2 text-xl font-black tracking-tight text-heading">
        <span aria-hidden className={`h-5 w-1.5 rounded-full ${bar}`} />
        {children}
      </h2>
      {href && (
        <Link href={href} className="shrink-0 text-sm font-semibold text-lds-green hover:underline dark:text-green-300">
          {more ?? "Tout voir"} →
        </Link>
      )}
    </div>
  );
}
