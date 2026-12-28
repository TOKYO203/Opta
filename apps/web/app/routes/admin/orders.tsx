import { data, Form, Link, useLoaderData } from "react-router";
import { cloudflareContext } from "../../lib/cloudflare-context";
import { adminSelect, requireAdmin } from "../../lib/admin.server";
import type { AdminOrder, AdminOrderItem } from "../../lib/admin-types";
import { ORDER_STATUS_LABELS } from "../../lib/admin-types";
import {
  AdminError,
  EmptyState,
  formatDate,
  formatMga,
  matchesText,
  PageHeader,
  StatusBadge,
} from "./shared";
import type { Route } from "./+types/orders";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Commandes — Administration OPTA" },
    { name: "description", content: "Liste des commandes OPTA." },
  ];
}

export async function loader({ context, request }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  const auth = await requireAdmin(env, request);
  if (auth instanceof Response) return auth;

  const url = new URL(request.url);
  const q = (url.searchParams.get("q") ?? "").trim();
  const status = (url.searchParams.get("statut") ?? "").trim();

  try {
    const [orders, items] = await Promise.all([
      adminSelect<AdminOrder>(auth, "orders", {
        select: "id,reference,customer_name,customer_phone,delivery_address,pilot_zone,total_mga,currency,payment_method,status,created_at,updated_at",
        order: "created_at.desc",
        limit: "500",
      }),
      adminSelect<AdminOrderItem>(auth, "order_items", {
        select: "order_id,quantity",
        limit: "5000",
      }),
    ]);

    const itemCountByOrder = new Map<string, number>();
    for (const item of items) {
      itemCountByOrder.set(item.order_id, (itemCountByOrder.get(item.order_id) ?? 0) + item.quantity);
    }

    const filtered = orders.filter((order) => {
      const matchesStatus = !status || order.status === status;
      return matchesStatus && matchesText(
        [order.reference, order.customer_name, order.customer_phone, order.delivery_address],
        q,
      );
    });

    return data(
      { orders: filtered, itemCountByOrder: Object.fromEntries(itemCountByOrder), q, status, error: null },
      { headers: auth.headers },
    );
  } catch (error) {
    console.error("Admin orders load failed", error);
    return data(
      {
        orders: [] as AdminOrder[],
        itemCountByOrder: {} as Record<string, number>,
        q,
        status,
        error: "Les commandes n'ont pas pu être chargées.",
      },
      { headers: auth.headers },
    );
  }
}

export default function AdminOrdersPage() {
  const { orders, itemCountByOrder, q, status, error } = useLoaderData<typeof loader>();

  return (
    <>
      <PageHeader
        title="Commandes"
        description="Consultez les commandes enregistrées, puis ouvrez leur détail pour suivre les statuts et attribuer un livreur."
      />

      {error ? <AdminError>{error}</AdminError> : null}

      <Form className="admin-filters" method="get">
        <label>
          Rechercher
          <input name="q" type="search" defaultValue={q} placeholder="Référence, client, téléphone ou adresse" />
        </label>
        <label>
          Statut
          <select name="statut" defaultValue={status}>
            <option value="">Tous les statuts</option>
            {Object.entries(ORDER_STATUS_LABELS).map(([value, label]) => (
              <option value={value} key={value}>{label}</option>
            ))}
          </select>
        </label>
        <div className="admin-filter-actions">
          <button className="admin-button admin-button-primary" type="submit">Filtrer</button>
          <Link className="admin-text-link" to="/admin/commandes">Réinitialiser</Link>
        </div>
      </Form>

      {orders.length === 0 ? (
        <EmptyState
          title="Aucune commande"
          description="Aucune commande ne correspond aux filtres actuels."
        />
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Référence</th>
                <th>Client</th>
                <th>Articles</th>
                <th>Total</th>
                <th>Paiement</th>
                <th>Statut</th>
                <th>Créée le</th>
                <th>Détail</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id}>
                  <td>
                    <code>{order.reference}</code>
                    <small className="admin-cell-note">{order.pilot_zone}</small>
                  </td>
                  <td>
                    <strong>{order.customer_name}</strong>
                    <small className="admin-cell-note">{order.customer_phone}</small>
                    <details className="admin-detail">
                      <summary>Adresse</summary>
                      <p>{order.delivery_address}</p>
                    </details>
                  </td>
                  <td>{itemCountByOrder[order.id] ?? 0}</td>
                  <td><strong>{formatMga(order.total_mga)}</strong></td>
                  <td>{order.payment_method === "cash_on_delivery" ? "À la livraison" : order.payment_method}</td>
                  <td><StatusBadge value={order.status} labels={ORDER_STATUS_LABELS} /></td>
                  <td>{formatDate(order.created_at)}</td>
                  <td>
                    <Link className="admin-text-link" to={`/admin/commandes/${order.id}`}>
                      Ouvrir
                    </Link>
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
