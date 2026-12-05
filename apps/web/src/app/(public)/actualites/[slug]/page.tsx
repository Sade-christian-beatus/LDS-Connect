// Article rédigé par la Ligue (communiqué, vie des clubs, billetterie, partenaires).
import Link from "next/link";
import { Suspense } from "react";
import { PitchLines } from "@/components/Illustrations";
import { TeamBadge } from "@/components/TeamBadge";
import { formatDate, formatDateTime, NEWS_CATEGORY_LABEL, paragraphs } from "@/lib/format";
import { apiGet } from "@/lib/server-api";
import type { NewsArticle } from "@/lib/types";

export default function ArticlePage({ params }: PageProps<"/actualites/[slug]">) {
  return (
    <Suspense fallback={<p className="text-subtle">Chargement de l&apos;article…</p>}>
      <Article params={params} />
    </Suspense>
  );
}

async function Article({ params }: { params: PageProps<"/actualites/[slug]">["params"] }) {
  const { slug } = await params;
  const [a, others] = await Promise.all([
    apiGet<NewsArticle>(`/news/${encodeURIComponent(slug)}`),
    apiGet<NewsArticle[]>("/news?limit=4").catch(() => [] as NewsArticle[]),
  ]);
  const more = others.filter((o) => o.slug !== a.slug).slice(0, 3);
  return (
    <>
      <title>{`${a.title} · LDS Connect`}</title>
      <meta name="description" content={a.summary} />
      <header className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#06180d] via-pitch to-lds-green p-6 text-white shadow-lg sm:p-8">
        <PitchLines className="text-white/[0.06]" />
        <div className="relative flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div className="max-w-3xl space-y-3">
            <nav aria-label="Fil d'Ariane" className="text-xs font-semibold text-green-100">
              <Link href="/actualites" className="hover:underline">
                Actualités
              </Link>{" "}
              › <span className="text-lds-gold">{NEWS_CATEGORY_LABEL[a.category]}</span>
            </nav>
            <h1 className="text-3xl font-black leading-tight sm:text-4xl">{a.title}</h1>
            <p className="text-lg text-green-50/90">{a.summary}</p>
            <p className="text-sm text-white/70">
              Publié le <time dateTime={a.published_at}>{formatDateTime(a.published_at)}</time>
              {a.team && <> · {a.team.name}</>}
            </p>
          </div>
          {a.team && (
            <span aria-hidden className="self-start rounded-3xl bg-white/15 p-1.5 md:self-center">
              <TeamBadge team={a.team} size="hero" />
            </span>
          )}
        </div>
      </header>

      <article className="mx-auto max-w-3xl space-y-4 rounded-2xl border border-line bg-surface p-6 text-lg leading-relaxed text-heading shadow-sm sm:p-8">
        {paragraphs(a.body).map((p, i) => (
          <p key={i} className="whitespace-pre-line">
            {p}
          </p>
        ))}
        <p className="border-t border-line pt-4 text-sm">
          <Link href="/actualites" className="font-semibold text-lds-green hover:underline dark:text-green-300">
            ← Toutes les actualités
          </Link>
          {a.team && (
            <>
              {" · "}
              <Link href={`/equipes/${a.team.slug}`} className="font-semibold text-lds-green hover:underline dark:text-green-300">
                Fiche de {a.team.short_name}
              </Link>
            </>
          )}
        </p>
      </article>

      {more.length > 0 && (
        <section aria-labelledby="autres" className="space-y-3">
          <h2 id="autres" className="text-xl font-black text-heading">
            Autres articles
          </h2>
          <ul className="grid gap-4 sm:grid-cols-3">
            {more.map((o) => (
              <li key={o.slug} className="relative rounded-2xl border border-line bg-surface p-4 shadow-sm hover:shadow-md">
                <p className="text-xs text-subtle">
                  {NEWS_CATEGORY_LABEL[o.category]} · {formatDate(o.published_at)}
                </p>
                <h3 className="mt-1 font-bold leading-snug text-heading">
                  <Link href={`/actualites/${o.slug}`} className="after:absolute after:inset-0 hover:underline">
                    {o.title}
                  </Link>
                </h3>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
