import Link from "next/link";
import { Suspense } from "react";
import { ResultsBars } from "@/components/ResultsBars";
import { SectionTitle } from "@/components/SectionTitle";
import { BALLOT_KIND_LABEL, formatDateTime, remaining } from "@/lib/format";
import { apiGet } from "@/lib/server-api";
import type { BallotOut } from "@/lib/types";
import { VoteWidget } from "./vote-widget";

export default function VotePage({ params }: PageProps<"/votes/[id]">) {
  return (
    <Suspense fallback={<p className="text-subtle">Chargement du vote…</p>}>
      <Ballot params={params} />
    </Suspense>
  );
}

async function Ballot({ params }: { params: PageProps<"/votes/[id]">["params"] }) {
  const { id } = await params;
  const b = await apiGet<BallotOut>(`/ballots/${encodeURIComponent(id)}`);
  return (
    <>
      <title>{`${b.title} · LDS Connect`}</title>
      <header className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-lds-red via-red-800 to-[#3a0d0d] p-6 text-white shadow-xl sm:p-8">
        <div aria-hidden className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full border-[26px] border-lds-gold/15" />
        <nav aria-label="Fil d'Ariane" className="relative text-xs font-semibold text-red-100">
          <Link href="/votes" className="hover:underline">
            Votes du public
          </Link>{" "}
          › <span className="text-lds-gold">{BALLOT_KIND_LABEL[b.kind]}</span>
        </nav>
        <h1 className="relative mt-2 text-3xl font-black leading-tight sm:text-4xl">{b.title}</h1>
        {b.description && <p className="relative mt-2 max-w-2xl text-red-50">{b.description}</p>}
        <div className="relative mt-4 flex flex-wrap gap-2 text-sm">
          <span className="rounded-full bg-black/25 px-3 py-1">
            Du {formatDateTime(b.opens_at)} au {formatDateTime(b.closes_at)}
          </span>
          {b.state === "open" && <span className="rounded-full bg-lds-gold px-3 py-1 font-bold text-pitch">{remaining(b.closes_at)}</span>}
          <span className="rounded-full bg-black/25 px-3 py-1">{b.is_paid ? "Vote payant" : "Vote gratuit"} · 1 vote par numéro</span>
        </div>
        {b.state === "open" && (
          <ol className="relative mt-5 grid max-w-xl grid-cols-3 gap-2 text-xs font-semibold" aria-label="Étapes">
            {["Choisissez", "Votre numéro", "Code SMS"].map((t, i) => (
              <li key={t} className="flex items-center gap-2 rounded-xl bg-white/10 px-2 py-2">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white font-black text-lds-red">{i + 1}</span>
                {t}
              </li>
            ))}
          </ol>
        )}
      </header>

      {b.state === "open" && <VoteWidget ballot={b} />}
      {b.state === "upcoming" && <p className="rounded-2xl bg-blue-50 dark:bg-blue-950/40 p-4 text-blue-900 dark:text-blue-100">Le vote ouvrira le {formatDateTime(b.opens_at)}.</p>}
      {b.state === "closed" && <p className="rounded-2xl bg-soft p-4 font-semibold">Le vote est terminé.</p>}

      <section className="space-y-2">
        <SectionTitle bar="bg-lds-gold">Résultats{b.state === "open" ? " provisoires" : ""}</SectionTitle>
        {b.results_visible && b.results ? (
          <>
            <ResultsBars results={b.results} />
            <p className="text-xs text-subtle">{b.results.participants} votant(s).</p>
          </>
        ) : (
          <p className="text-sm text-muted">
            {b.results_publish_at
              ? `Les résultats seront publiés le ${formatDateTime(b.results_publish_at)}.`
              : "Les résultats seront publiés après la clôture du vote."}
          </p>
        )}
      </section>
    </>
  );
}
