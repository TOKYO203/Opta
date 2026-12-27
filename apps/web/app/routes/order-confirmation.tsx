import { Link, useLoaderData } from "react-router";
import { cloudflareContext } from "../lib/cloudflare-context";
import { getSupabaseConfig } from "../lib/supabase";
import type { Route } from "./+types/order-confirmation";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Confirmation de commande — OPTA Madagascar" },
    { name: "description", content: "Votre commande a été enregistrée avec succès." },
    { property: "og:type", content: "website" },
    { property: "og:site_name", content: "OPTA Madagascar" },
    { property: "og:title", content: "Confirmation de commande — OPTA Madagascar" },
    { name: "twitter:card", content: "summary" },
  ];
}

export async function loader({ context, request }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  const config = getSupabaseConfig(env);
  const url = new URL(request.url);
  const reference = (url.searchParams.get("reference") ?? "").trim();
  return { reference, configured: !!config };
}

export default function OrderConfirmationPage() {
  const { reference, configured } = useLoaderData<typeof loader>();

  if (!reference) {
    return (
      <section className="order-empty" aria-label="Aucune commande">
        <p className="eyebrow"><span className="status-dot" /> Aucune commande</p>
        <h1>Aucune référence de commande</h1>
        <p>La confirmation de votre commande n'a pas pu être affichée.</p>
        <Link className="button button-primary" to="/">Retour à l'accueil</Link>
      </section>
    );
  }

  return (
    <section className="order-confirmation" aria-label="Confirmation de commande">
      <header className="order-header">
        <h1>Confirmation de commande</h1>
      </header>

      <div className="order-confirmation-details">
        <p><strong>Votre référence de commande :</strong> {reference}</p>

        {!configured ? (
          <p className="application-note">
            Merci d'avoir passé commande. Le règlement et le suivi seront
            activés prochainement. Vous recevrez une confirmation par téléphone.
          </p>
        ) : (
          <p className="order-success">
            Votre commande a bien été enregistrée. Nous vous contacterons
            sous peu pour confirmer les détails et organiser la livraison.
          </p>
        )}

        {!configured ? (
          <p className="application-note">
            Si vous avez des questions, contactez-nous par téléphone aux coordonnées
            du site.
          </p>
        ) : null}

        <Link className="button button-primary" to="/">
          Continuer vos achats
        </Link>
      </div>
    </section>
  );
}
