import { Link, useLoaderData } from "react-router";
import { cloudflareContext } from "../lib/cloudflare-context";
import { getSupabaseConfig } from "../lib/supabase";
import { SiteHeader } from "../components/site-header";
import { SiteFooter } from "../components/site-footer";
import type { Route } from "./+types/order-tracking";
import "../delivery.css";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Suivi de livraison — OPTA Madagascar" },
    { name: "description", content: "Retrouvez vos commandes et préparez le suivi de livraison OPTA." },
  ];
}

export async function loader({ context, request }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  const config = getSupabaseConfig(env);
  const url = new URL(request.url);
  return {
    reference: (url.searchParams.get("reference") ?? "").trim(),
    configured: Boolean(config),
  };
}

export default function OrderTrackingPage() {
  const { reference, configured } = useLoaderData<typeof loader>();
  return (
    <>
      <SiteHeader />
      <main className="container order-tracking delivery-customer-page" id="main-content" tabIndex={-1}>
        <section className="delivery-customer-hero">
          <p className="eyebrow"><span className="status-dot" /> OPTA DELIVERY</p>
          <h1>Votre commande, en toute transparence.</h1>
          <p>
            Retrouvez vos commandes, consultez leur avancement et accédez au suivi
            de livraison dès qu'un livreur prend en charge votre colis.
          </p>
          {reference ? <span className="delivery-reference-chip">Référence recherchée : {reference}</span> : null}
        </section>

        <section className="delivery-customer-panel" aria-labelledby="delivery-access-title">
          <div className="delivery-customer-panel-icon" aria-hidden="true">⌖</div>
          <div className="delivery-customer-panel-copy">
            <p className="eyebrow">Espace personnel sécurisé</p>
            <h2 id="delivery-access-title">Accédez à vos commandes</h2>
            <p>
              Pour protéger votre nom, votre adresse et les informations de livraison,
              OPTA affiche le détail d'une commande uniquement dans l'espace du client connecté.
              Une simple référence ne suffit pas à ouvrir un suivi.
            </p>
            <div className="delivery-customer-actions">
              <Link className="button button-primary" to="/connexion">Me connecter</Link>
              <Link className="delivery-secondary-link" to="/historique-commandes">Voir mes commandes</Link>
            </div>
          </div>
        </section>

        <section className="delivery-customer-features" aria-label="Fonctionnalités de suivi">
          <article>
            <span className="delivery-feature-number">01</span>
            <h3>Étapes de livraison</h3>
            <p>Préparation, attribution au livreur, départ en livraison et confirmation de réception.</p>
          </article>
          <article>
            <span className="delivery-feature-number">02</span>
            <h3>Carte en direct</h3>
            <p>La position du livreur sera affichée uniquement pendant une mission active et autorisée.</p>
            <span className="delivery-feature-status">En préparation</span>
          </article>
          <article>
            <span className="delivery-feature-number">03</span>
            <h3>Informations fiables</h3>
            <p>Chaque mise à jour indiquera son heure, afin de distinguer une position récente d'une position indisponible.</p>
          </article>
        </section>

        {!configured ? (
          <p className="delivery-setup-note" role="status">
            Le service de suivi connecté n'est pas configuré dans cet environnement.
          </p>
        ) : null}
      </main>
      <SiteFooter />
    </>
  );
}
