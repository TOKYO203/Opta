import { data, Link, useLoaderData } from "react-router";
import { cloudflareContext } from "../lib/cloudflare-context";
import { resolveAuthUser } from "../lib/auth";
import { loadOwnerOrders, ORDER_STATUS_LABELS, type OrderHistoryOrder } from "../lib/orders";
import { SiteHeader } from "../components/site-header";
import { SiteFooter } from "../components/site-footer";
import { CustomerLivePosition } from "../components/customer-live-position";
import type { Route } from "./+types/order-confirmation";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Commande — OPTA Madagascar" },
    { name: "description", content: "Information sur votre commande OPTA." },
  ];
}

export async function loader({ context, params, request }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  const { user, accessToken, setCookieHeaders } = await resolveAuthUser(env, request);
  const headers = new Headers();
  for (const cookie of setCookieHeaders) headers.append("Set-Cookie", cookie);

  const url = new URL(request.url);
  const reference = (params.reference ?? url.searchParams.get("reference") ?? "").trim();
  let order: OrderHistoryOrder | null = null;
  let unavailable = false;
  if (user && accessToken && reference) {
    const result = await loadOwnerOrders(env, accessToken, user.id, reference);
    if (result.ok) order = result.orders[0] ?? null;
    else unavailable = true;
  }

  return data(
    { reference, order, unavailable, authenticated: Boolean(user) },
    { headers },
  );
}

function formatPrice(price: number): string {
  try {
    return `${new Intl.NumberFormat("fr-FR").format(price)} MGA`;
  } catch {
    return `${price} MGA`;
  }
}

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  try {
    return new Intl.DateTimeFormat("fr-FR", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(date);
  } catch {
    return value;
  }
}

export default function OrderConfirmationPage() {
  const { reference, order, unavailable, authenticated } = useLoaderData<typeof loader>();
  return (
    <>
      <SiteHeader />
      <main className="container" id="main-content" tabIndex={-1}>
        {order ? (
          <section className="order-confirmation" aria-label="Commande enregistrée">
            <p className="eyebrow"><span className="status-dot" /> Commande enregistrée</p>
            <h1>Votre commande est enregistrée</h1>
            <p className="lead">
              Référence <strong>{order.reference}</strong>, enregistrée le {formatDate(order.createdAt)}.
            </p>
            <div className="order-confirmation-details">
              <div className="order-confirmation-summary">
                <span className="order-status-badge">{ORDER_STATUS_LABELS[order.status]}</span>
                <strong>{formatPrice(order.totalMga)}</strong>
              </div>
              <ul className="order-confirmation-items">
                {order.items.map((item) => (
                  <li key={item.id}>
                    <span>{item.titleSnapshot} × {item.quantity}</span>
                    <span>{formatPrice(item.unitPriceMga * item.quantity)}</span>
                  </li>
                ))}
              </ul>
              <p>
                <strong>Livraison :</strong> {order.deliveryAddress}, {order.pilotZone}
              </p>
              <p>
                <strong>Destinataire :</strong> {order.customerName} · {order.customerPhone}
              </p>
              <p>
                <strong>Paiement :</strong> à la livraison (COD). Aucun paiement en ligne
                n'a été effectué.
              </p>
              {order.status === "out_for_delivery" ? (
                <CustomerLivePosition orderId={order.id} />
              ) : null}
            </div>
            <div className="order-confirmation-actions">
              <Link className="button button-primary" to="/historique-commandes">
                Voir mes commandes
              </Link>
              <Link className="button button-light" to="/catalogue">Continuer le catalogue</Link>
            </div>
          </section>
        ) : (
          <section className="order-confirmation" aria-label="Information commande">
            <p className="eyebrow"><span className="status-dot" /> Information commande</p>
            <h1>Information de commande</h1>
            <p className="application-note" role="status">
              {unavailable
                ? "Les informations de cette commande sont momentanément indisponibles."
                : authenticated
                  ? "Aucune commande correspondante n'est accessible depuis votre compte."
                  : "Cette page ne confirme pas qu'une commande a été enregistrée. Connectez-vous pour consulter vos commandes."}
            </p>
            {reference ? <p>Référence : {reference}</p> : null}
            <div className="order-confirmation-actions">
              {authenticated ? (
                <Link className="button button-primary" to="/historique-commandes">Voir mes commandes</Link>
              ) : (
                <Link className="button button-primary" to={`/connexion?redirect=${encodeURIComponent(`/commande/${reference}`)}`}>
                  Se connecter
                </Link>
              )}
              <Link className="button button-light" to="/catalogue">Retour au catalogue</Link>
            </div>
          </section>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
