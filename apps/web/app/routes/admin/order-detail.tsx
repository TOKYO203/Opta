import { data, Form, Link, useActionData, useLoaderData } from "react-router";
import { cloudflareContext } from "../../lib/cloudflare-context";
import {
  adminRpc,
  adminSelect,
  friendlyAdminError,
  requireAdmin,
  requireAdminAction,
} from "../../lib/admin.server";
import type {
  AdminCourierApplication,
  AdminDeliveryMission,
  AdminOrder,
  AdminOrderDetailItem,
  AdminOrderStatusHistory,
} from "../../lib/admin-types";
import {
  DELIVERY_STATUS_LABELS,
  ORIGIN_LABELS,
  ORDER_STATUS_LABELS,
} from "../../lib/admin-types";
import {
  ADMIN_ORDER_TRANSITIONS,
  canAssignCourier,
  requiresOrderTransitionReason,
} from "../../lib/order-workflow";
import {
  ActionFeedback,
  AdminError,
  EmptyState,
  PageHeader,
  StatusBadge,
  formatDate,
  formatMga,
  shortId,
} from "./shared";
import type { Route } from "./+types/order-detail";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Commande — Administration OPTA" },
    { name: "description", content: "Détail et suivi d'une commande OPTA." },
  ];
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const HISTORY_SOURCE_LABELS: Record<string, string> = {
  admin: "Administration",
  courier: "Livreur",
  customer: "Client",
  system: "Système",
};

const EMPTY_LOAD = {
  order: null as AdminOrder | null,
  items: [] as AdminOrderDetailItem[],
  mission: null as AdminDeliveryMission | null,
  activePosition: null as {
    mission_id: string;
    latitude: number;
    longitude: number;
    accuracy_m: number;
    recorded_at: string;
    updated_at: string;
  } | null,
  couriers: [] as AdminCourierApplication[],
  history: [] as AdminOrderStatusHistory[],
  error: null as string | null,
};

export async function loader({ context, params, request }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  const auth = await requireAdmin(env, request);
  if (auth instanceof Response) return auth;

  const orderId = params.id ?? "";
  if (!UUID_PATTERN.test(orderId)) {
    return data(
      { ...EMPTY_LOAD, error: "Commande introuvable." },
      { status: 404, headers: auth.headers },
    );
  }

  try {
    const orders = await adminSelect<AdminOrder>(auth, "orders", {
      select:
        "id,reference,customer_name,customer_phone,delivery_address,pilot_zone,total_mga,currency,payment_method,status,created_at,updated_at",
      id: `eq.${orderId}`,
      limit: "1",
    });
    const order = orders[0];
    if (!order) {
      return data(
        { ...EMPTY_LOAD, error: "Commande introuvable." },
        { status: 404, headers: auth.headers },
      );
    }

    const [items, missions, history, couriers] = await Promise.all([
      adminSelect<AdminOrderDetailItem>(auth, "order_items", {
        select:
          "id,order_id,product_id,seller_profile_id,title_snapshot,unit_price_mga,quantity,origin_snapshot,created_at",
        order_id: `eq.${orderId}`,
        order: "created_at.asc",
        limit: "500",
      }),
      adminSelect<AdminDeliveryMission>(auth, "delivery_missions", {
        select:
          "id,order_id,courier_application_id,status,cod_collected_mga,assigned_at,completed_at,created_at,updated_at",
        order_id: `eq.${orderId}`,
        limit: "1",
      }),
      adminSelect<AdminOrderStatusHistory>(auth, "order_status_history", {
        select: "id,order_id,from_status,to_status,changed_by,source,reason,created_at",
        order_id: `eq.${orderId}`,
        order: "created_at.asc,id.asc",
        limit: "200",
      }),
      adminSelect<AdminCourierApplication>(auth, "courier_applications", {
        select:
          "id,reference,full_name,phone,email,transport,zones,availability,experience,pilot_zone,status,applicant_user_id,created_at,updated_at",
        status: "eq.approved",
        applicant_user_id: "not.is.null",
        order: "full_name.asc",
        limit: "500",
      }),
    ]);
    const mission = missions[0] ?? null;
    const activePositions = mission?.status === "in_transit"
      ? await adminRpc<Array<{
          mission_id: string;
          latitude: number;
          longitude: number;
          accuracy_m: number;
          recorded_at: string;
          updated_at: string;
        }>>(auth, "admin_list_active_mission_positions", {})
      : [];
    const activePosition = activePositions.find(
      (position) => position.mission_id === mission?.id,
    ) ?? null;

    return data(
      {
        order,
        items,
        mission,
        activePosition,
        couriers,
        history,
        error: null,
      },
      { headers: auth.headers },
    );
  } catch (loadError) {
    console.error("Admin order detail load failed", loadError);
    return data(
      { ...EMPTY_LOAD, error: "La commande n'a pas pu être chargée." },
      { status: 500, headers: auth.headers },
    );
  }
}

export async function action({ context, request }: Route.ActionArgs) {
  const { env } = context.get(cloudflareContext);
  const auth = await requireAdminAction(env, request);
  if (auth instanceof Response) return auth;

  const form = await request.formData();
  const orderId = String(form.get("orderId") ?? "").trim();
  const intent = String(form.get("intent") ?? "").trim();
  if (!UUID_PATTERN.test(orderId)) {
    return data({ error: "Commande invalide." }, { headers: auth.headers });
  }

  try {
    if (intent === "transition") {
      const status = String(form.get("status") ?? "").trim();
      const reason = String(form.get("reason") ?? "").trim();
      if (!status) {
        return data({ error: "Statut cible manquant." }, { headers: auth.headers });
      }
      if (requiresOrderTransitionReason(status) && !reason) {
        return data(
          { error: "Un motif est requis pour annuler ou rembourser une commande." },
          { headers: auth.headers },
        );
      }
      await adminRpc(auth, "admin_transition_order_status", {
        p_order_id: orderId,
        p_status: status,
        p_reason: reason || null,
      });
      return data(
        { ok: true, message: "Le statut de la commande a été mis à jour." },
        { headers: auth.headers },
      );
    }

    if (intent === "assign") {
      const courierId = String(form.get("courierId") ?? "").trim();
      if (!UUID_PATTERN.test(courierId)) {
        return data({ error: "Livreur invalide." }, { headers: auth.headers });
      }
      await adminRpc(auth, "admin_assign_delivery_mission", {
        p_order_id: orderId,
        p_courier_application_id: courierId,
      });
      return data(
        { ok: true, message: "Le livreur a été attribué à la commande." },
        { headers: auth.headers },
      );
    }

    return data({ error: "Action inconnue." }, { headers: auth.headers });
  } catch (actionError) {
    console.error("Admin order detail action failed", actionError);
    return data({ error: friendlyAdminError(actionError) }, { headers: auth.headers });
  }
}

export default function AdminOrderDetailPage() {
  const { order, items, mission, activePosition, couriers, history, error } = useLoaderData<typeof loader>();
  const actionData = useActionData<typeof action>();

  if (!order) {
    return (
      <>
        <PageHeader
          eyebrow="Commande"
          title="Commande introuvable"
          description="Cette commande n'existe pas ou n'est pas accessible."
          actions={<Link className="admin-text-link" to="/admin/commandes">Retour aux commandes</Link>}
        />
        {error ? <AdminError>{error}</AdminError> : null}
      </>
    );
  }

  const assignedCourier = mission?.courier_application_id
    ? couriers.find((courier) => courier.id === mission.courier_application_id) ?? null
    : null;
  const nextStatuses = ADMIN_ORDER_TRANSITIONS[order.status] ?? [];
  const missionActive = Boolean(
    mission && ["assigned", "accepted", "picked_up", "in_transit"].includes(mission.status),
  );
  const canAssign = canAssignCourier(order.status, mission?.status);
  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <>
      <PageHeader
        eyebrow="Commande"
        title={order.reference}
        description="Suivez la préparation, l'attribution du livreur et les transitions de statut de cette commande."
        actions={<Link className="admin-text-link" to="/admin/commandes">Retour aux commandes</Link>}
      />

      <ActionFeedback data={actionData} />
      {error ? <AdminError>{error}</AdminError> : null}

      <section className="admin-section" aria-labelledby="order-summary-title">
        <div className="admin-section-heading">
          <div>
            <p className="admin-eyebrow">Suivi</p>
            <h2 id="order-summary-title">Commande et livraison</h2>
          </div>
          <StatusBadge value={order.status} labels={ORDER_STATUS_LABELS} />
        </div>
        <dl className="admin-order-summary">
          <div><dt>Client</dt><dd>{order.customer_name}</dd></div>
          <div><dt>Téléphone</dt><dd>{order.customer_phone}</dd></div>
          <div><dt>Adresse</dt><dd>{order.delivery_address}</dd></div>
          <div><dt>Zone</dt><dd>{order.pilot_zone}</dd></div>
          <div><dt>Articles</dt><dd>{totalItems}</dd></div>
          <div><dt>Total</dt><dd><strong>{formatMga(order.total_mga)}</strong></dd></div>
          <div><dt>Paiement</dt><dd>{order.payment_method === "cash_on_delivery" ? "À la livraison" : order.payment_method}</dd></div>
          <div><dt>Créée le</dt><dd>{formatDate(order.created_at)}</dd></div>
        </dl>
      </section>

      <section className="admin-section" aria-labelledby="order-items-title">
        <div className="admin-section-heading">
          <div>
            <p className="admin-eyebrow">Contenu</p>
            <h2 id="order-items-title">Articles commandés</h2>
          </div>
          <span className="admin-count">{items.length} ligne{items.length > 1 ? "s" : ""}</span>
        </div>
        {items.length === 0 ? (
          <EmptyState title="Aucun article enregistré" />
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Produit</th>
                  <th>Origine</th>
                  <th>Quantité</th>
                  <th>Prix unitaire</th>
                  <th>Total ligne</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <strong>{item.title_snapshot}</strong>
                      {item.seller_profile_id ? (
                        <small className="admin-cell-note">Vendeur {shortId(item.seller_profile_id)}</small>
                      ) : null}
                    </td>
                    <td>{ORIGIN_LABELS[item.origin_snapshot] ?? item.origin_snapshot}</td>
                    <td>{item.quantity}</td>
                    <td>{formatMga(item.unit_price_mga)}</td>
                    <td><strong>{formatMga(Number(item.unit_price_mga) * item.quantity)}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="admin-order-grid">
        <section className="admin-card" aria-labelledby="order-status-action-title">
          <div className="admin-card-heading">
            <div>
              <p className="admin-eyebrow">Transition</p>
              <h2 id="order-status-action-title">Faire évoluer le statut</h2>
            </div>
            <StatusBadge value={order.status} labels={ORDER_STATUS_LABELS} />
          </div>
          {nextStatuses.length === 0 ? (
            <p className="admin-form-note">Cette commande est dans un statut terminal.</p>
          ) : (
            <Form className="admin-stack-form" method="post">
              <input type="hidden" name="intent" value="transition" />
              <input type="hidden" name="orderId" value={order.id} />
              <label>
                Nouveau statut
                <select name="status" defaultValue={nextStatuses[0]}>
                  {nextStatuses.map((status) => (
                    <option value={status} key={status}>
                      {ORDER_STATUS_LABELS[status] ?? status}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Motif
                <input
                  name="reason"
                  type="text"
                  maxLength={500}
                  placeholder="Obligatoire pour annuler ou rembourser"
                />
              </label>
              <button className="admin-button admin-button-primary" type="submit">
                Enregistrer le statut
              </button>
            </Form>
          )}
        </section>

        <section className="admin-card" aria-labelledby="order-mission-title">
          <div className="admin-card-heading">
            <div>
              <p className="admin-eyebrow">Livreur</p>
              <h2 id="order-mission-title">Mission de livraison</h2>
            </div>
            {mission ? <StatusBadge value={mission.status} labels={DELIVERY_STATUS_LABELS} /> : null}
          </div>
          {mission ? (
            <>
              <dl className="admin-order-summary admin-order-summary-compact">
                <div><dt>Livreur</dt><dd>{assignedCourier?.full_name ?? "Compte lié introuvable"}</dd></div>
                <div><dt>Téléphone</dt><dd>{assignedCourier?.phone ?? "—"}</dd></div>
                <div><dt>Transport</dt><dd>{assignedCourier?.transport ?? "—"}</dd></div>
                <div><dt>Attribuée le</dt><dd>{formatDate(mission.assigned_at)}</dd></div>
                <div><dt>Terminée le</dt><dd>{formatDate(mission.completed_at)}</dd></div>
                <div><dt>COD encaissé</dt><dd>{formatMga(mission.cod_collected_mga)}</dd></div>
              </dl>
              {mission.status === "in_transit" ? (
                <p className="admin-form-note" role="status">
                  {activePosition
                    ? `Position GPS reçue le ${formatDate(activePosition.recorded_at)} · précision ${Math.round(Number(activePosition.accuracy_m))} m.`
                    : "Aucune position GPS reçue pour cette mission en cours."}
                </p>
              ) : null}
            </>
          ) : (
            <p className="admin-form-note">Aucune mission de livraison n'est encore créée.</p>
          )}

          {missionActive ? (
            <p className="admin-form-note">
              Mission active : elle ne peut pas être réattribuée tant qu'elle n'a
              pas échoué, été annulée ou été livrée.
            </p>
          ) : null}

          {canAssign && couriers.length > 0 ? (
            <Form className="admin-stack-form" method="post">
              <input type="hidden" name="intent" value="assign" />
              <input type="hidden" name="orderId" value={order.id} />
              <label>
                Livreur à attribuer
                <select name="courierId" defaultValue={mission?.courier_application_id ?? undefined}>
                  {couriers.map((courier) => (
                    <option value={courier.id} key={courier.id}>
                      {courier.full_name} · {courier.transport} · {courier.reference}
                    </option>
                  ))}
                </select>
              </label>
              <button className="admin-button admin-button-primary" type="submit">
                {mission ? "Réattribuer le livreur" : "Attribuer le livreur"}
              </button>
            </Form>
          ) : null}

          {canAssign && couriers.length === 0 ? (
            <p className="admin-form-note">
              Aucun livreur approuvé et lié à un compte n'est disponible.
            </p>
          ) : null}

          {!canAssign
            && !missionActive
            && !["prepared", "assigned", "out_for_delivery", "delivered", "cancelled", "refunded"].includes(order.status) ? (
            <p className="admin-form-note">
              Passez d'abord la commande en préparation, prête à expédier ou en livraison.
            </p>
          ) : null}
        </section>
      </div>

      <section className="admin-section" aria-labelledby="order-history-title">
        <div className="admin-section-heading">
          <div>
            <p className="admin-eyebrow">Traçabilité</p>
            <h2 id="order-history-title">Historique des transitions</h2>
          </div>
          <span className="admin-count">{history.length} événement{history.length > 1 ? "s" : ""}</span>
        </div>
        {history.length === 0 ? (
          <EmptyState title="Aucune transition enregistrée" />
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>De</th>
                  <th>Vers</th>
                  <th>Source</th>
                  <th>Auteur</th>
                  <th>Motif</th>
                </tr>
              </thead>
              <tbody>
                {history.map((entry) => (
                  <tr key={entry.id}>
                    <td>{formatDate(entry.created_at)}</td>
                    <td>{entry.from_status ? ORDER_STATUS_LABELS[entry.from_status] ?? entry.from_status : "—"}</td>
                    <td><StatusBadge value={entry.to_status} labels={ORDER_STATUS_LABELS} /></td>
                    <td>{HISTORY_SOURCE_LABELS[entry.source] ?? entry.source}</td>
                    <td>{entry.changed_by ? shortId(entry.changed_by) : "—"}</td>
                    <td>{entry.reason ?? "—"}</td>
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
