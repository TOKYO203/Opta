import { Link, useLoaderData, redirect } from "react-router";
import { cloudflareContext } from "../lib/cloudflare-context";
import { getUser, getAuthCookies, getSupabaseAuthConfig } from "../lib/auth";
import { SiteHeader } from "../components/site-header";
import { SiteFooter } from "../components/site-footer";
import type { Route } from "./+types/seller-dashboard";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Tableau de bord vendeur — OPTA Madagascar" },
    { name: "description", content: "Gérez vos produits et commandes OPTA." },
    { property: "og:type", content: "website" },
    { property: "og:site_name", content: "OPTA Madagascar" },
    { property: "og:title", content: "Tableau de bord vendeur — OPTA Madagascar" },
    { name: "twitter:card", content: "summary" },
  ];
}

export async function loader({ context, request }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  const config = getSupabaseAuthConfig(env);
  const { accessToken } = getAuthCookies(request);
  if (!accessToken) {
    return redirect("/connexion");
  }

  const user = await getUser(env, accessToken);
  if (!user) {
    return redirect("/connexion");
  }

  return { user, configured: !!config };
}

export default function SellerDashboardPage() {
  const { user } = useLoaderData<typeof loader>();

  return (
    <section className="seller-dashboard" aria-label="Tableau de bord vendeur">
      <header className="seller-dashboard-header">
        <h1>Bienvenue, vendeur</h1>
        <p>OPTA Madagascar</p>
      </header>

      <div className="seller-dashboard-content">
        <section className="seller-dashboard-section">
          <h2>Mes produits</h2>
          <p className="application-note">
            Vos produits publiés apparaîtront ici. Le catalogue est consultable
            par tous les visiteurs.
          </p>
          <Link className="button button-primary" to="/vendeurs/candidature">
            Publier un nouveau produit
          </Link>
        </section>

        <section className="seller-dashboard-section">
          <h2>Mes commandes</h2>
          <p className="application-note">
            Suivez vos commandes en cours et les paiements COD.
          </p>
          <Link className="button button-primary" to="/suivi">
            Suivre mes commandes
          </Link>
        </section>

        <section className="seller-dashboard-section">
          <h2>Profil</h2>
          <div className="seller-dashboard-profile">
            <p><strong>Email :</strong> {user.email}</p>
            <p><strong>Nom :</strong> {user.userMetadata?.display_name || "Non renseigné"}</p>
          </div>
        </section>
      </div>

      <Link className="button button-light" to="/">
        Retour à l'accueil
      </Link>
    </section>
  );
}
