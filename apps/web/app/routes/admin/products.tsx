import { data, Form, Link, redirect, useActionData, useLoaderData } from "react-router";
import { cloudflareContext } from "../../lib/cloudflare-context";
import { adminRpc, friendlyAdminError, requireAdmin, requireAdminAction } from "../../lib/admin.server";
import type { AdminProduct } from "../../lib/admin-types";
import { PRODUCT_STATUS_LABELS } from "../../lib/admin-types";
import { deleteProductImages } from "../../lib/product-publishing.server";
import {
  ActionFeedback,
  AdminError,
  EmptyState,
  formatDate,
  formatMga,
  PageHeader,
  StatusBadge,
} from "./shared";
import type { Route } from "./+types/products";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Produits — Administration OPTA" },
    { name: "description", content: "Liste et publication des produits OPTA." },
  ];
}

const originLabels: Record<string, string> = {
  made_in_madagascar: "Fabriqué à Madagascar",
  transformed_in_madagascar: "Transformé à Madagascar",
  imported: "Importé",
  to_confirm: "Origine à confirmer",
};

export async function loader({ context, request }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  const auth = await requireAdmin(env, request);
  if (auth instanceof Response) return auth;

  const url = new URL(request.url);
  const q = (url.searchParams.get("q") ?? "").trim();
  const status = (url.searchParams.get("statut") ?? "").trim();
  const nature = (url.searchParams.get("nature") ?? "all").trim();
  const flash = url.searchParams.has("demo_deleted")
    ? `${url.searchParams.get("demo_deleted") ?? "0"} produit(s) de démonstration supprimé(s).`
    : url.searchParams.has("deleted")
      ? "Le produit a été supprimé."
      : null;

  try {
    const allProducts = await adminRpc<AdminProduct[]>(auth, "admin_list_products", {
      p_search: null,
      p_status: null,
    });
    const products = q || status
      ? await adminRpc<AdminProduct[]>(auth, "admin_list_products", {
          p_search: q || null,
          p_status: status || null,
        })
      : allProducts;
    const demoCount = allProducts.filter((product) => product.is_demo).length;
    const displayed = nature === "demo"
      ? products.filter((product) => product.is_demo)
      : nature === "real"
        ? products.filter((product) => !product.is_demo)
        : products;
    return data(
      { products: displayed, demoCount, nature, q, status, flash, error: null },
      { headers: auth.headers },
    );
  } catch (error) {
    console.error("Admin products load failed", error);
    return data(
      {
        products: [] as AdminProduct[],
        demoCount: 0,
        nature,
        q,
        status,
        flash,
        error: "Les produits n'ont pas pu être chargés.",
      },
      { headers: auth.headers },
    );
  }
}

export async function action({ context, request }: Route.ActionArgs) {
  const { env } = context.get(cloudflareContext);
  const auth = await requireAdminAction(env, request);
  if (auth instanceof Response) return auth;

  const form = await request.formData();
  const intent = String(form.get("intent") ?? "").trim();
  if (intent === "delete_demo") {
    if (form.get("confirm") !== "on") {
      return data(
        { error: "Cochez la case de confirmation avant de supprimer les produits de démonstration." },
        { headers: auth.headers },
      );
    }
    try {
      const result = await adminRpc<{ deleted_count: number; image_paths?: string[] }>(
        auth,
        "admin_delete_demo_products",
        { p_confirmed: true },
      );
      await deleteProductImages(auth, result.image_paths ?? []);
      return redirect(`/admin/produits?demo_deleted=${result.deleted_count ?? 0}`, {
        headers: auth.headers,
      });
    } catch (error) {
      console.error("Admin demo cleanup failed", error);
      return data({ error: friendlyAdminError(error) }, { headers: auth.headers });
    }
  }

  const productId = String(form.get("productId") ?? "").trim();
  const status = String(form.get("status") ?? "").trim();
  const reason = String(form.get("reason") ?? "").trim();
  if (!productId || !status) {
    return data({ error: "Produit ou statut manquant." }, { headers: auth.headers });
  }

  try {
    await adminRpc<AdminProduct>(auth, "admin_set_product_status", {
      p_product_id: productId,
      p_status: status,
      p_reason: reason || null,
    });
    return data({ ok: true, message: "Le statut du produit a été mis à jour." }, { headers: auth.headers });
  } catch (error) {
    console.error("Admin product status update failed", error);
    return data({ error: friendlyAdminError(error) }, { headers: auth.headers });
  }
}

export default function AdminProductsPage() {
  const { products, demoCount, nature, q, status, flash, error } = useLoaderData<typeof loader>();
  const actionData = useActionData<typeof action>();

  return (
    <>
      <PageHeader
        title="Produits"
        description="Consultez les produits réels et le catalogue de démonstration, puis ouvrez ou suspendez leur publication. Chaque changement est journalisé."
        actions={
          <Link className="admin-button admin-button-primary" to="/admin/produits/nouveau">
            Publier un produit
          </Link>
        }
      />

      <ActionFeedback data={actionData} />
      {flash ? (
        <p className="admin-alert admin-alert-success" role="status">
          {flash}
        </p>
      ) : null}
      {error ? <AdminError>{error}</AdminError> : null}

      {demoCount > 0 ? (
        <section className="admin-alert admin-alert-warning admin-demo-cleanup">
          <p>
            <strong>{demoCount} produit(s) de démonstration</strong> sont encore présents.
            Ils sont identifiés par le badge « Démo » et ne doivent pas être confondus avec
            des produits réels.
          </p>
          <Form className="admin-stack-form" method="post">
            <input type="hidden" name="intent" value="delete_demo" />
            <label className="admin-check-row">
              <input type="checkbox" name="confirm" required />
              Je confirme la suppression définitive de tous les produits de démonstration.
            </label>
            <button className="admin-button admin-button-danger" type="submit">
              Supprimer les {demoCount} produits de démonstration
            </button>
          </Form>
        </section>
      ) : null}

      <Form className="admin-filters" method="get">
        <label>
          Rechercher
          <input name="q" type="search" defaultValue={q} placeholder="Nom ou slug" />
        </label>
        <label>
          Statut
          <select name="statut" defaultValue={status}>
            <option value="">Tous les statuts</option>
            {Object.entries(PRODUCT_STATUS_LABELS).map(([value, label]) => (
              <option value={value} key={value}>{label}</option>
            ))}
          </select>
        </label>
        <label>
          Nature
          <select name="nature" defaultValue={nature}>
            <option value="all">Tous</option>
            <option value="real">Produits réels</option>
            <option value="demo">Produits de démonstration</option>
          </select>
        </label>
        <div className="admin-filter-actions">
          <button className="admin-button admin-button-primary" type="submit">Filtrer</button>
          <Link className="admin-text-link" to="/admin/produits">Réinitialiser</Link>
        </div>
      </Form>

      {products.length === 0 ? (
        <EmptyState
          title="Aucun produit"
          description="Aucun produit ne correspond aux filtres actuels."
        />
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Produit</th>
                <th>Type</th>
                <th>Origine</th>
                <th>Prix</th>
                <th>Stock</th>
                <th>Statut</th>
                <th>Mise à jour</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {products.map((product) => (
                <tr key={product.id}>
                  <td>
                    <strong>{product.name}</strong>
                    {product.is_demo ? (
                      <span className="admin-badge admin-badge-demo">Démo</span>
                    ) : null}
                    {product.is_featured ? (
                      <span className="admin-badge admin-badge-featured">Mis en avant</span>
                    ) : null}
                    <small className="admin-cell-note">
                      <Link className="admin-text-link" to={`/admin/produits/${product.id}`}>
                        Modifier
                      </Link>
                      {product.status === "published" ? (
                        <>
                          {" · "}
                          <Link className="admin-text-link" to={`/catalogue/${product.slug}`}>
                            Voir la fiche publique
                          </Link>
                        </>
                      ) : null}
                    </small>
                  </td>
                  <td>{product.product_type === "kit" ? "Kit" : "Article"}</td>
                  <td>{originLabels[product.origin] ?? product.origin}</td>
                  <td>
                    {formatMga(product.price_mga)}
                    {product.compare_at_price_mga !== null ? (
                      <small className="admin-cell-note">
                        Avant remise : {formatMga(product.compare_at_price_mga)}
                      </small>
                    ) : null}
                  </td>
                  <td>{product.stock_quantity}</td>
                  <td><StatusBadge value={product.status} labels={PRODUCT_STATUS_LABELS} /></td>
                  <td>{formatDate(product.updated_at)}</td>
                  <td>
                    <details className="admin-disclosure">
                      <summary>Traiter</summary>
                      {product.status === "published" ? (
                        <Form className="admin-stack-form" method="post">
                          <input type="hidden" name="productId" value={product.id} />
                          <input type="hidden" name="status" value="suspended" />
                          <label>
                            Motif de suspension
                            <input name="reason" type="text" placeholder="Optionnel" maxLength={500} />
                          </label>
                          <button className="admin-button admin-button-danger" type="submit">
                            Suspendre
                          </button>
                        </Form>
                      ) : (
                        <Form className="admin-stack-form" method="post">
                          <input type="hidden" name="productId" value={product.id} />
                          <input type="hidden" name="status" value="published" />
                          <p className="admin-form-note">
                            La publication rend le produit visible dans le catalogue public.
                          </p>
                          <button className="admin-button admin-button-primary" type="submit">
                            Publier
                          </button>
                        </Form>
                      )}
                    </details>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
