import { useState } from "react";
import { Link, useLoaderData } from "react-router";
import { cloudflareContext } from "../lib/cloudflare-context";
import { getSupabaseConfig } from "../lib/supabase";
import { ORDER_STATUS_LABELS } from "../lib/orders";
import { SiteHeader } from "../components/site-header";
import { SiteFooter } from "../components/site-footer";
import type { Route } from "./+types/order-history";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Historique des commandes — OPTA Madagascar" },
    { name: "description", content: "Consultez l'historique de vos commandes OPTA." },
    { property: "og:type", content: "website" },
    { property: "og:site_name", content: "OPTA Madagascar" },
    { property: "og:title", content: "Historique des commandes — OPTA Madagascar" },
    { name: "twitter:card", content: "summary" },
  ];
}

export async function loader({ context }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  const config = getSupabaseConfig(env);
  return { configured: !!config, env };
}

export default function OrderHistoryPage() {
  const { configured, env } = useLoaderData<typeof loader>();
  const [phone, setPhone] = useState("");
  const [reference, setReference] = useState("");
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searched, setSearched] = useState(false);

  async function handleSearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setSearched(true);

    const config = await getSupabaseConfig(env);
    if (!config) {
      setError("Service non configuré.");
      setLoading(false);
      return;
    }

    try {
      let url = `${config.url}/rest/v1/orders?select=*&order=created_at.desc`;

      if (reference.trim()) {
        url += `&reference=eq.${encodeURIComponent(reference.trim())}`;
      } else if (phone.trim()) {
        url += `&customer_phone=eq.${encodeURIComponent(phone.trim())}`;
      } else {
        setError("Entrez un téléphone ou une référence.");
        setLoading(false);
        return;
      }

      const res = await fetch(url, {
        headers: {
          apikey: config.anonKey,
          Authorization: `Bearer ${config.anonKey}`,
          Accept: "application/json",
        },
      });

      if (!res.ok) {
        setError("Erreur lors de la recherche.");
        setLoading(false);
        return;
      }

      const data = await res.json();
      setOrders(Array.isArray(data) ? data : []);
    } catch {
      setError("Erreur réseau. Réessayez.");
    }
    setLoading(false);
  }

  function formatPrice(price: number, currency: string): string {
    try {
      return new Intl.NumberFormat("fr-FR").format(price) + " " + currency;
    } catch {
      return `${price} ${currency}`;
    }
  }

  return (
    <section className="order-history-page" aria-label="Historique des commandes">
      <header className="order-history-header">
        <h1>Historique des commandes</h1>
        <p>Recherchez vos commandes par téléphone ou référence.</p>
      </header>

      {!configured ? (
        <p className="application-note">
          Le service de commande n'est pas encore configuré.
        </p>
      ) : (
        <>
          <form className="order-history-search" onSubmit={handleSearch}>
            <div className="form-grid">
              <div className="form-group">
                <label>Téléphone</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="034 00 000 00"
                />
              </div>
              <div className="form-group">
                <label>Référence de commande</label>
                <input
                  type="text"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  placeholder="OPT-XXXXXXX"
                />
              </div>
            </div>
            <button type="submit" className="button button-primary" disabled={loading}>
              {loading ? "Recherche..." : "Rechercher"}
            </button>
          </form>

          {error ? (
            <p className="application-error">{error}</p>
          ) : null}

          {searched && orders.length === 0 ? (
            <p className="application-note">
              Aucune commande trouvée.
            </p>
          ) : null}

          {orders.length > 0 ? (
            <div className="order-history-list">
              {orders.map((order) => (
                <article className="order-history-item" key={order.id}>
                  <div className="order-history-item-header">
                    <strong>{order.reference}</strong>
                    <span className="order-history-status">
                      {ORDER_STATUS_LABELS[order.status as keyof typeof ORDER_STATUS_LABELS] || order.status}
                    </span>
                  </div>
                  <p className="order-history-details">
                    {order.customer_name} · {order.customer_phone} · {order.delivery_address}
                  </p>
                  <p className="order-history-total">
                    Total : {formatPrice(order.total_mga, order.currency)}
                  </p>
                  <Link
                    className="button button-light"
                    to={`/suivi?reference=${order.reference}`}
                  >
                    Suivre
                  </Link>
                </article>
              ))}
            </div>
          ) : null}
        </>
      )}

      <Link className="button button-light" to="/">
        Retour à l'accueil
      </Link>
    </section>
  );
}
