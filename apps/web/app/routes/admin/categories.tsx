import { data, Form, Link, useActionData, useLoaderData } from "react-router";
import { cloudflareContext } from "../../lib/cloudflare-context";
import { adminRpc, adminSelect, friendlyAdminError, requireAdmin, requireAdminAction } from "../../lib/admin.server";
import type { AdminCategory } from "../../lib/admin-types";
import {
  ActionFeedback,
  AdminError,
  EmptyState,
  matchesText,
  PageHeader,
  StatusBadge,
} from "./shared";
import type { Route } from "./+types/categories";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Catégories — Administration OPTA" },
    { name: "description", content: "Gestion des catégories du catalogue OPTA." },
  ];
}

const ACTIVE_LABELS: Record<string, string> = {
  active: "Active",
  inactive: "Inactive",
};

export async function loader({ context, request }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  const auth = await requireAdmin(env, request);
  if (auth instanceof Response) return auth;

  const url = new URL(request.url);
  const q = (url.searchParams.get("q") ?? "").trim();
  const actif = (url.searchParams.get("actif") ?? "").trim();

  try {
    const categories = await adminSelect<AdminCategory>(auth, "categories", {
      select: "id,name,slug,description,sort_order,is_active",
      order: "sort_order.asc,name.asc",
      limit: "300",
    });

    const filtered = categories.filter((category) => {
      const matchesActive =
        actif === "" ||
        (actif === "active" && category.is_active) ||
        (actif === "inactive" && !category.is_active);
      return matchesActive && matchesText([category.name, category.slug, category.description], q);
    });

    return data({ categories: filtered, q, actif, error: null }, { headers: auth.headers });
  } catch (error) {
    console.error("Admin categories load failed", error);
    return data(
      { categories: [] as AdminCategory[], q, actif, error: "Les catégories n'ont pas pu être chargées." },
      { headers: auth.headers },
    );
  }
}

export async function action({ context, request }: Route.ActionArgs) {
  const { env } = context.get(cloudflareContext);
  const auth = await requireAdminAction(env, request);
  if (auth instanceof Response) return auth;

  const form = await request.formData();
  const intent = String(form.get("intent") ?? "");
  const categoryId = String(form.get("categoryId") ?? "").trim();
  const name = String(form.get("name") ?? "");
  const slug = String(form.get("slug") ?? "");
  const description = String(form.get("description") ?? "");
  const sortOrderRaw = String(form.get("sortOrder") ?? "0").trim();
  const sortOrder = Number(sortOrderRaw);
  const isActiveValue = String(form.get("isActive") ?? "true");

  if (intent !== "create" && intent !== "update") {
    return data({ error: "Action de catégorie inconnue." }, { headers: auth.headers });
  }
  if (intent === "update" && !categoryId) {
    return data({ error: "Catégorie manquante." }, { headers: auth.headers });
  }
  if (!Number.isInteger(sortOrder)) {
    return data({ error: "L'ordre de tri doit être un nombre entier." }, { headers: auth.headers });
  }

  try {
    await adminRpc<AdminCategory>(auth, "admin_upsert_category", {
      p_id: categoryId || null,
      p_name: name,
      p_slug: slug,
      p_description: description,
      p_sort_order: sortOrder,
      p_is_active: isActiveValue === "true",
    });
    return data(
      { ok: true, message: intent === "create" ? "La catégorie a été créée." : "La catégorie a été mise à jour." },
      { headers: auth.headers },
    );
  } catch (error) {
    console.error("Admin category upsert failed", error);
    return data({ error: friendlyAdminError(error) }, { headers: auth.headers });
  }
}

export default function AdminCategoriesPage() {
  const { categories, q, actif, error } = useLoaderData<typeof loader>();
  const actionData = useActionData<typeof action>();

  return (
    <>
      <PageHeader
        title="Catégories"
        description="Organisez les familles du catalogue. Les catégories inactives restent visibles ici mais plus sur la boutique."
      />

      <ActionFeedback data={actionData} />
      {error ? <AdminError>{error}</AdminError> : null}

      <Form className="admin-filters" method="get">
        <label>
          Rechercher
          <input name="q" type="search" defaultValue={q} placeholder="Nom, slug ou description" />
        </label>
        <label>
          Disponibilité
          <select name="actif" defaultValue={actif}>
            <option value="">Toutes</option>
            <option value="active">Actives</option>
            <option value="inactive">Inactives</option>
          </select>
        </label>
        <div className="admin-filter-actions">
          <button className="admin-button admin-button-primary" type="submit">Filtrer</button>
          <Link className="admin-text-link" to="/admin/categories">Réinitialiser</Link>
        </div>
      </Form>

      <section className="admin-section" aria-labelledby="new-category-title">
        <div className="admin-section-heading">
          <div>
            <p className="admin-eyebrow">Catalogue</p>
            <h2 id="new-category-title">Nouvelle catégorie</h2>
          </div>
        </div>
        <Form className="admin-create-form" method="post">
          <input type="hidden" name="intent" value="create" />
          <label>
            Nom *
            <input name="name" type="text" required minLength={2} maxLength={120} placeholder="Kits scolaires" />
          </label>
          <label>
            Slug *
            <input name="slug" type="text" required maxLength={120} pattern="[a-z0-9]+(-[a-z0-9]+)*" placeholder="kits-scolaires" />
          </label>
          <label className="admin-form-wide">
            Description
            <textarea name="description" rows={3} maxLength={1000} placeholder="Description courte de la catégorie." />
          </label>
          <label>
            Ordre de tri
            <input name="sortOrder" type="number" step="1" defaultValue={0} />
          </label>
          <label>
            Statut
            <select name="isActive" defaultValue="true">
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </select>
          </label>
          <div className="admin-form-actions admin-form-wide">
            <button className="admin-button admin-button-primary" type="submit">Créer la catégorie</button>
          </div>
        </Form>
      </section>

      <section className="admin-section" aria-labelledby="category-list-title">
        <div className="admin-section-heading">
          <div>
            <p className="admin-eyebrow">Catalogue</p>
            <h2 id="category-list-title">Catégories existantes</h2>
          </div>
          <span className="admin-count">{categories.length} affichée{categories.length > 1 ? "s" : ""}</span>
        </div>

        {categories.length === 0 ? (
          <EmptyState
            title="Aucune catégorie"
            description="Aucune catégorie ne correspond aux filtres actuels."
          />
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Catégorie</th>
                  <th>Description</th>
                  <th>Ordre</th>
                  <th>Statut</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {categories.map((category) => (
                  <tr key={category.id}>
                    <td>
                      <strong>{category.name}</strong>
                      <small className="admin-cell-note">{category.slug}</small>
                    </td>
                    <td className="admin-cell-wrap">{category.description || "—"}</td>
                    <td>{category.sort_order}</td>
                    <td>
                      <StatusBadge
                        value={category.is_active ? "active" : "inactive"}
                        labels={ACTIVE_LABELS}
                      />
                    </td>
                    <td>
                      <details className="admin-disclosure">
                        <summary>Modifier</summary>
                        <Form className="admin-stack-form" method="post">
                          <input type="hidden" name="intent" value="update" />
                          <input type="hidden" name="categoryId" value={category.id} />
                          <label>
                            Nom
                            <input name="name" type="text" required minLength={2} maxLength={120} defaultValue={category.name} />
                          </label>
                          <label>
                            Slug
                            <input name="slug" type="text" required maxLength={120} pattern="[a-z0-9]+(-[a-z0-9]+)*" defaultValue={category.slug} />
                          </label>
                          <label>
                            Description
                            <textarea name="description" rows={3} maxLength={1000} defaultValue={category.description ?? ""} />
                          </label>
                          <label>
                            Ordre de tri
                            <input name="sortOrder" type="number" step="1" defaultValue={category.sort_order} />
                          </label>
                          <label>
                            Statut
                            <select name="isActive" defaultValue={category.is_active ? "true" : "false"}>
                              <option value="true">Active</option>
                              <option value="false">Inactive</option>
                            </select>
                          </label>
                          <button className="admin-button admin-button-primary" type="submit">
                            Enregistrer
                          </button>
                        </Form>
                      </details>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
