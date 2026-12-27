import { Link, useLoaderData, useSearchParams } from "react-router";
import { cloudflareContext } from "../lib/cloudflare-context";
import { getSupabaseConfig } from "../lib/supabase";
import { getOrder, getDeliveryMission, ORDER_STATUS_LABELS, DELIVERY_STATUS_LABELS } from "../lib/orders";
import { SiteHeader } from "../components/site-header";
import { SiteFooter } from "../components/site-footer";
import type { Route } from "./+types/order-tracking";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Suivi de commande — OPTA Madagascar" },
    { name: "description", content: "Suivez l'état de votre commande OPTA." },
    { property: "og:type", content: "website" },
    { property: "og:site_name", content: "OPTA Madagascar" },
    { property: "og:title", content: "Suivi de commande — OPTA Madagascar" },
    { name: "twitter:card", content: "summary" },
  ];
}

export async function loader({ context, request }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  const config = getSupabaseConfig(env);
  const url = new URL(request.url);
  const reference = (url.searchParams.get("reference") ?? "").trim();
  const order = reference ? await getOrder(env, reference) : null;
  const deliveryMission = order ? await getDeliveryMission(env, order.id) : null;
  return { reference, order, deliveryMission, configured: !!config };
}

export default function OrderTrackingPage() {
  const { reference, order, deliveryMission, configured } = useLoaderData<typeof loader>();

  if (!order && !reference) {
    return (
      <section className="order-empty" aria-label="Aucune commande">
        <p className="eyebrow"><span className="status-dot" /> Aucune commande</p>
        <h1>Aucune commande trouvée</h1>
        <p>Entrez votre référence de commande pour suivre son état.</p>
        <Link className="button button-primary" to="/">Retour à l'accueil</Link>
      </section>
    );
  }

  const statusLabel = ORDER_STATUS_LABELS[order?.status as keyof typeof ORDER_STATUS_LABELS] || order?.status;
  const deliveryLabel = deliveryMission
    ? DELIVERY_STATUS_LABELS[deliveryMission.status as keyof typeof DELIVERY_STATUS_LABELS] || deliveryMission.status
    : null;

  return (
    <section className="order-tracking" aria-label="Suivi de commande">
      <header className="order-header">
        <h1>Suivi de votre commande</h1>
      </header>

      {!order && reference ? (
        <p className="application-error">
          Aucune commande trouvée avec la référence "{reference}".
        </p>
      ) : null}

      {order ? (
        <div className="order-summary">
          <div className="order-info">
            <p><strong>Référence :</strong> {order.reference}</p>
            <p><strong>Client :</strong> {order.customerName}</p>
            <p><strong>Téléphone :</strong> {order.customerPhone}</p>
            <p><strong>Adresse :</strong> {order.deliveryAddress}</p>
            <p><strong>Zone pilote :</strong> {order.pilotZone}</p>
            <p><strong>Mode paiement :</strong> {order.paymentMethod}</p>
          </div>

          <div className="order-status">
            <p><strong>État :</strong> <span>{statusLabel}</span></p>
            {deliveryMission && (
              <p>
                <strong>Livraison :</strong> <span>{deliveryLabel}</span>
              </p>
            )}
            {deliveryMission?.proofText && (
              <p><strong>Preuve :</strong> {deliveryMission.proofText}</p>
            )}
          </div>

          <div className="order-actions">
            {order.status === "delivered" ? (
              <p>Votre commande a été livrée avec succès.</p>
            ) : order.status === "cancelled" ? (
              <p>Cette commande a été annulée.</p>
            ) : (
              <p>Votre commande est en cours de traitement.</p>
            )}
          </div>

          <Link className="button button-primary" to="/">
            Retour à l'accueil
          </Link>
        </div>
      ) : (
        <div className="order-pending">
          <p>En attente de confirmation de commande.</p>
          <p>Votre référence : {reference}</p>
          <p>Nous vous contacterons sous peu.</p>
        </div>
      )}
    </section>
  );
}
