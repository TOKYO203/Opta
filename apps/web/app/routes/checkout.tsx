import { Link } from "react-router";
import type { Route } from "./+types/checkout";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Commande temporairement indisponible — OPTA Madagascar" },
    { name: "description", content: "La prise de commande OPTA est en cours de sécurisation." },
  ];
}

export default function CheckoutPage() {
  return (
    <main className="checkout-page" aria-labelledby="checkout-title">
      <header className="cart-header">
        <h1 id="checkout-title">Commande temporairement indisponible</h1>
      </header>
      <p className="application-note" role="status">
        Le parcours de commande est suspendu pendant la mise en place de la
        validation serveur des prix, des stocks et des données de livraison.
        Aucun paiement ne sera demandé et aucune commande ne sera enregistrée
        depuis cette page.
      </p>
      <p>
        Votre panier reste disponible. Vous pourrez reprendre votre sélection
        lorsque le service de commande sécurisé sera activé.
      </p>
      <div className="cart-actions">
        <Link className="button button-primary" to="/panier">Retour au panier</Link>
        <Link className="button button-light" to="/catalogue">Continuer le catalogue</Link>
      </div>
    </main>
  );
}
