import { data, Link, redirect, useLoaderData } from "react-router";
import { cloudflareContext } from "../lib/cloudflare-context";
import { resolveAuthUser } from "../lib/auth";
import {
  ORDER_STATUS_LABELS,
  loadOwnerOrders,
  type OrderHistoryOrder,
} from "../lib/orders";
import { SiteHeader } from "../components/site-header";
import { SiteFooter } from "../components/site-footer";
import { CustomerLivePosition } from "../components/customer-live-position";
import type { Route } from "./+types/order-history";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Historique des commandes — OPTA Madagascar" },
    { name: "description", content: "Historique privé des commandes OPTA." },
  ];
}

export async function loader({ context, request }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  const { user, accessToken, setCookieHeaders } = await resolveAuthUser(env, request);
  const headers = new Headers();
  for (const cookie of setCookieHeaders) headers.append("Set-Cookie", cookie);
  if (!user || !accessToken) {
    return redirect(`/connexion?redirect=${encodeURIComponent("/historique-commandes")}`, { headers });
  }
  const result = await loadOwnerOrders(env, accessToken, user.id);
  return data({ email: user.email, result }, { headers });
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

function OrderHistoryCard({ order }: { order: OrderHistoryOrder }) {
  return (
    <article className="order-history-card">
      <header className="order-history-card-header">
        <div>
          <p className="order-history-reference">{order.reference}</p>
          <p className="order-history-date">Commandée le {formatDate(order.createdAt)}</p>
        </div>
        <div className="order-history-status">
          <span className={`order-status-badge order-status-${order.status}`}>
            {ORDER_STATUS_LABELS[order.status]}
          </span>
          <strong>{formatPrice(order.totalMga)}</strong>
        </div>
      </header>

      <div className="order-history-body">
        <ul className="order-history-items">
          {order.items.map((item) => (
            <li key={item.id}>
              <span>
                <strong>{item.titleSnapshot}</strong>
                <small>{item.quantity} × {formatPrice(item.unitPriceMga)}</small>
              </span>
              <span>{formatPrice(item.unitPriceMga * item.quantity)}</span>
            </li>
          ))}
        </ul>

        <dl className="order-history-delivery">
          <div>
            <dt>Livraison</dt>
            <dd>{order.deliveryAddress}, {order.pilotZone}</dd>
          </div>
          <div>
            <dt>Destinataire</dt>
            <dd>{order.customerName} · {order.customerPhone}</dd>
          </div>
          <div>
            <dt>Paiement</dt>
            <dd>À la livraison (COD)</dd>
          </div>
        </dl>
      </div>

      {order.status === "out_for_delivery" ? (
        <CustomerLivePosition orderId={order.id} />
      ) : null}

      <footer className="order-history-card-footer">
        <Link className="text-link" to={`/commande/${order.reference}`}>
          Voir le détail <span aria-hidden="true">→</span>
        </Link>
      </footer>
    </article>
  );
}

export default function OrderHistoryPage() {
  const { email, result } = useLoaderData<typeof loader>();
  return (
    <>
      <SiteHeader />
      <main className="container" id="main-content" tabIndex={-1}>
        <section className="order-history-page" aria-label="Historique des commandes">
          <header className="order-history-header">
            <p className="eyebrow"><span className="status-dot" /> Espace personnel</p>
            <h1>Historique des commandes</h1>
            <p className="lead">Les commandes rattachées à {email}.</p>
          </header>

          {!result.ok ? (
            <div className="order-history-state">
              <h2>Historique momentanément indisponible</h2>
              <p>Les commandes ne peuvent pas être vérifiées pour le moment.</p>
              <a className="button button-primary" href="/historique-commandes">Réessayer</a>
            </div>
          ) : result.orders.length === 0 ? (
            <div className="order-history-state">
              <p className="eyebrow"><span className="status-dot" /> Aucune commande</p>
              <h2>Votre historique est vide</h2>
              <p>Vos prochaines commandes apparaîtront ici, rattachées à votre compte.</p>
              <Link className="button button-primary" to="/catalogue">Découvrir le catalogue</Link>
            </div>
          ) : (
            <div className="order-history-list">
              {result.orders.map((order) => (
                <OrderHistoryCard key={order.id} order={order} />
              ))}
            </div>
          )}

          <div className="order-history-actions">
            <Link className="button button-light" to="/compte">Retour au compte</Link>
            <Link className="button button-light" to="/catalogue">Continuer le catalogue</Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
