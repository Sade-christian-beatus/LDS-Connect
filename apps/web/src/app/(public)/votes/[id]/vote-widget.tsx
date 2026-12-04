"use client";
// Vote en trois étapes : choix → numéro de téléphone → code reçu par SMS.
import { useRouter } from "next/navigation";
import { useState } from "react";
import { TeamBadge } from "@/components/TeamBadge";
import type { BallotOut, CodeSent } from "@/lib/types";

async function post<T>(path: string, body: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/v1${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  } catch {
    throw new Error("Pas de connexion : vérifiez votre réseau et réessayez.");
  }
  if (res.status === 429) throw new Error("Trop de demandes : patientez quelques minutes avant de réessayer.");
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(typeof data.detail === "string" ? data.detail : "Une erreur est survenue, réessayez.");
  }
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
}

export function VoteWidget({ ballot }: { ballot: BallotOut }) {
  const router = useRouter();
  const [choices, setChoices] = useState<string[]>([]);
  const [phone, setPhone] = useState("");
  const [sent, setSent] = useState<CodeSent | null>(null);
  const [code, setCode] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const multi = ballot.max_choices > 1;

  const toggle = (id: string) =>
    setChoices((prev) =>
      prev.includes(id) ? prev.filter((c) => c !== id) : multi ? (prev.length < ballot.max_choices ? [...prev, id] : prev) : [id],
    );

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div role="status" className="rounded-xl bg-qualify p-5 text-heading">
        <p className="text-lg font-bold">Merci, votre vote est enregistré !</p>
        <p className="text-sm">Un seul vote est possible par numéro pour ce scrutin.</p>
      </div>
    );
  }

  return (
    <section className="space-y-5 rounded-2xl border border-line bg-surface p-4 shadow-sm sm:p-6" aria-label="Voter">
      <fieldset disabled={!!sent} className="space-y-2">
        <legend className="mb-3 text-lg font-black text-heading">
          1. {multi ? `Choisissez jusqu'à ${ballot.max_choices} propositions` : "Choisissez votre favori"}
          {multi && <span className="ml-2 text-sm font-normal text-subtle">({choices.length}/{ballot.max_choices})</span>}
        </legend>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {ballot.options.map((o) => {
            const on = choices.includes(o.id);
            return (
              <li key={o.id}>
                <label
                  className={`relative flex h-full cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 p-4 text-center transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-lds-gold ${
                    on ? "border-lds-green bg-qualify shadow-md" : "border-line bg-surface hover:border-lds-green/50"
                  }`}
                >
                  <input
                    type={multi ? "checkbox" : "radio"}
                    name="choice"
                    checked={on}
                    onChange={() => toggle(o.id)}
                    className="absolute inset-0 z-10 h-full w-full cursor-pointer appearance-none rounded-2xl opacity-0"
                  />
                  <span
                    aria-hidden
                    className={`absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full text-sm font-black ${
                      on ? "bg-lds-green text-white" : "border-2 border-line"
                    }`}
                  >
                    {on ? "✓" : ""}
                  </span>
                  {o.team ? (
                    <TeamBadge team={o.team} size="lg" />
                  ) : (
                    <span aria-hidden className="flex h-14 w-14 items-center justify-center rounded-full bg-soft text-2xl">
                      ★
                    </span>
                  )}
                  <span className="block font-black leading-tight">{o.label}</span>
                  {o.team && <span className="text-xs text-subtle">{o.team.name}</span>}
                </label>
              </li>
            );
          })}
        </ul>
      </fieldset>

      {!sent ? (
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!choices.length) return setError("Choisissez d'abord une proposition.");
            run(async () => setSent(await post<CodeSent>(`/ballots/${ballot.id}/code`, { phone, choices })));
          }}
        >
          <label className="block text-lg font-black text-heading" htmlFor="phone">
            2. Votre numéro de téléphone
          </label>
          <div className="flex gap-2">
            <input
              id="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="70 12 34 56"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-full border border-line bg-canvas px-4 py-2"
            />
            <button type="submit" disabled={busy} className="whitespace-nowrap rounded-full bg-lds-red px-5 py-2 font-bold text-white shadow hover:bg-red-700 disabled:opacity-60">
              Recevoir mon code
            </button>
          </div>
          <p className="text-xs text-subtle">
            Numéros du Burkina Faso. Votre numéro sert uniquement à garantir un vote par personne : il n&apos;est ni publié,
            ni utilisé à d&apos;autres fins.
          </p>
        </form>
      ) : (
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            run(async () => {
              await post(`/ballots/${ballot.id}/vote`, { challenge_id: sent.challenge_id, code });
              setDone(true);
              router.refresh(); // résultats en continu
            });
          }}
        >
          <label className="block text-lg font-black text-heading" htmlFor="code">
            3. Code reçu par SMS au {sent.phone_hint}
          </label>
          <div className="flex gap-2">
            <input
              id="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              className="w-40 rounded border border-line px-3 py-2 text-center font-mono text-lg tracking-widest"
            />
            <button type="submit" disabled={busy} className="rounded-full bg-lds-red px-5 py-2 font-bold text-white shadow hover:bg-red-700 disabled:opacity-60">
              Valider mon vote
            </button>
          </div>
          <button type="button" className="text-xs underline" onClick={() => { setSent(null); setCode(""); }}>
            Modifier mon choix ou mon numéro
          </button>
        </form>
      )}

      {error && (
        <p role="alert" className="rounded bg-red-50 dark:bg-red-950/40 p-2 text-sm text-lds-red">
          {error}
        </p>
      )}
    </section>
  );
}
