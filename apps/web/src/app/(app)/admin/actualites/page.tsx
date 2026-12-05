"use client";
// Actualités rédigées par la Ligue : communiqués, vie des clubs, billetterie, partenaires.
import Link from "next/link";
import { useCallback, useState } from "react";
import { Badge, Button, Dialog, Field, inputClass, Notice } from "@/components/admin/ui";
import { RequireAuth } from "@/components/RequireAuth";
import { useAuth } from "@/lib/auth";
import { formatDateTime, NEWS_CATEGORY_LABEL } from "@/lib/format";
import type { NewsAdmin, NewsCategory, PublicTeam } from "@/lib/types";
import { useApi } from "@/lib/use-api";

export default function NewsAdminPage() {
  return (
    <RequireAuth permission="news:manage">
      <NewsList />
    </RequireAuth>
  );
}

type Form = {
  id: string | null;
  title: string;
  summary: string;
  body: string;
  category: NewsCategory;
  team_id: string;
  status: "draft" | "published";
  published_at: string; // valeur d'un champ datetime-local (heure locale)
  pinned: boolean;
};

const EMPTY: Form = {
  id: null,
  title: "",
  summary: "",
  body: "",
  category: "communique",
  team_id: "",
  status: "draft",
  published_at: "",
  pinned: false,
};

/** ISO → valeur d'un champ datetime-local, en heure locale. */
function toLocalInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function newsBadge(a: Pick<NewsAdmin, "status" | "published_at">): { tone: "green" | "amber" | "stone"; label: string } {
  if (a.status === "draft") return { tone: "stone", label: "Brouillon" };
  if (a.published_at && new Date(a.published_at) > new Date()) return { tone: "amber", label: "Programmé" };
  return { tone: "green", label: "Publié" };
}

function NewsList() {
  const { api } = useAuth();
  const { data, error, reload } = useApi<NewsAdmin[]>("/admin/news");
  const { data: teams } = useApi<PublicTeam[]>("/teams");
  const [form, setForm] = useState<Form | null>(null);
  const [removing, setRemoving] = useState<NewsAdmin | null>(null);
  const [notice, setNotice] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const fail = useCallback((e: unknown) => setNotice({ tone: "error", text: e instanceof Error ? e.message : String(e) }), []);

  function edit(a: NewsAdmin) {
    setForm({
      id: a.id,
      title: a.title,
      summary: a.summary,
      body: a.body,
      category: a.category,
      team_id: a.team_id ?? "",
      status: a.status,
      published_at: toLocalInput(a.published_at),
      pinned: a.pinned,
    });
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    const { id, ...rest } = form;
    const body = {
      ...rest,
      team_id: rest.team_id || null,
      published_at: rest.published_at ? new Date(rest.published_at).toISOString() : null,
    };
    try {
      const a = await api<NewsAdmin>(id ? `/admin/news/${id}` : "/admin/news", {
        method: id ? "PATCH" : "POST",
        body: JSON.stringify(body),
      });
      setForm(null);
      reload();
      const st = newsBadge(a);
      setNotice({ tone: "ok", text: `« ${a.title} » enregistré (${st.label.toLowerCase()})` });
    } catch (err) {
      fail(err);
    }
  }

  async function doRemove() {
    if (!removing) return;
    try {
      await api(`/admin/news/${removing.id}`, { method: "DELETE" });
      setNotice({ tone: "ok", text: `« ${removing.title} » supprimé` });
      setRemoving(null);
      reload();
    } catch (err) {
      fail(err);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-pitch">Actualités</h1>
          <p className="text-sm text-stone-600">
            Articles rédigés par la Ligue, affichés sur la page Actualités avec les résultats et les annonces automatiques.
          </p>
        </div>
        <Button onClick={() => setForm({ ...EMPTY })}>+ Nouvel article</Button>
      </div>
      <Notice notice={notice} onClose={() => setNotice(null)} />
      {error && <p className="text-lds-red">{error}</p>}
      {data && data.length === 0 && <p className="text-stone-600">Aucun article pour le moment.</p>}
      {data && data.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-stone-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-stone-50 text-left text-xs uppercase text-stone-500">
              <tr>
                <th className="px-3 py-2">Titre</th>
                <th className="px-3 py-2">Rubrique</th>
                <th className="px-3 py-2">État</th>
                <th className="px-3 py-2">Publication</th>
                <th className="px-3 py-2">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {data.map((a) => {
                const st = newsBadge(a);
                return (
                  <tr key={a.id} className="border-t border-stone-100">
                    <td className="px-3 py-2">
                      <span className="font-semibold">{a.title}</span>
                      {a.pinned && (
                        <span className="ml-2">
                          <Badge tone="blue">À la une</Badge>
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2">{NEWS_CATEGORY_LABEL[a.category]}</td>
                    <td className="px-3 py-2">
                      <Badge tone={st.tone}>{st.label}</Badge>
                    </td>
                    <td className="px-3 py-2 tabular-nums">{a.published_at ? formatDateTime(a.published_at) : "—"}</td>
                    <td className="space-x-3 whitespace-nowrap px-3 py-2 text-right">
                      {st.label === "Publié" && (
                        <Link href={`/actualites/${a.slug}`} className="text-lds-green underline">
                          Voir
                        </Link>
                      )}
                      <Button variant="link" onClick={() => edit(a)} aria-label={`Modifier « ${a.title} »`}>
                        Modifier
                      </Button>
                      <Button variant="link" className="!text-lds-red" onClick={() => setRemoving(a)} aria-label={`Supprimer « ${a.title} »`}>
                        Supprimer
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={form !== null} title={form?.id ? "Modifier l'article" : "Nouvel article"} onClose={() => setForm(null)} wide>
        {form && (
          <form onSubmit={save} className="space-y-3">
            <Field label="Titre">
              <input required maxLength={160} className={inputClass} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </Field>
            <Field label="Chapô" hint="Une ou deux phrases, affichées sur la carte de l'article.">
              <textarea
                required
                maxLength={300}
                rows={2}
                className={inputClass}
                value={form.summary}
                onChange={(e) => setForm({ ...form, summary: e.target.value })}
              />
            </Field>
            <Field label="Texte" hint="Texte simple ; laissez une ligne vide entre deux paragraphes.">
              <textarea rows={8} className={inputClass} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Rubrique">
                <select
                  className={inputClass}
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value as NewsCategory })}
                >
                  {Object.entries(NEWS_CATEGORY_LABEL).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Équipe concernée" hint="Facultatif : l'article apparaît aussi pour les supporters du club.">
                <select className={inputClass} value={form.team_id} onChange={(e) => setForm({ ...form, team_id: e.target.value })}>
                  <option value="">Aucune</option>
                  {teams?.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="État">
                <select
                  className={inputClass}
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value as Form["status"] })}
                >
                  <option value="draft">Brouillon (non visible)</option>
                  <option value="published">Publié</option>
                </select>
              </Field>
              <Field label="Date de publication" hint="Vide : maintenant. Une date future programme l'article.">
                <input
                  type="datetime-local"
                  className={inputClass}
                  value={form.published_at}
                  onChange={(e) => setForm({ ...form, published_at: e.target.value })}
                />
              </Field>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={form.pinned} onChange={(e) => setForm({ ...form, pinned: e.target.checked })} />
              À la une (affiché en tête de la page Actualités)
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setForm(null)}>
                Annuler
              </Button>
              <Button type="submit">Enregistrer</Button>
            </div>
          </form>
        )}
      </Dialog>

      <Dialog open={removing !== null} title="Supprimer l'article" onClose={() => setRemoving(null)}>
        {removing && (
          <div className="space-y-3 text-sm">
            <p>
              Supprimer définitivement « {removing.title} » ? La suppression est inscrite au journal d&apos;audit.
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setRemoving(null)}>
                Annuler
              </Button>
              <Button variant="danger" onClick={doRemove}>
                Supprimer
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
