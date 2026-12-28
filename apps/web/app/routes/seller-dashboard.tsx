import { Link, redirect, data } from "react-router";
import { cloudflareContext } from "../lib/cloudflare-context";
import { resolveAuthUser } from "../lib/auth";
import { getProfile } from "../lib/profiles";
import type { Route } from "./+types/seller-dashboard";

export function meta({}: Route.MetaArgs) {
  return [{ title: "Tableau de bord vendeur — OPTA Madagascar" }, { name: "description", content: "Gérez vos produits OPTA." }];
}
export async function loader({ context, request }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  const { user, accessToken, setCookieHeaders } = await resolveAuthUser(env, request);
  const headers = new Headers();
  for (const cookie of setCookieHeaders) headers.append("Set-Cookie", cookie);
  if (!user || !accessToken) return redirect("/connexion", { headers });

  const profile = await getProfile(env, accessToken, user.id);
  const role = profile?.role ?? user.appMetadata?.role;
  const sellerProfileId = profile?.seller_profile_id ?? user.appMetadata?.seller_profile_id;
  if (role !== "seller" || !sellerProfileId) return redirect("/compte", { headers });
  return data({ user: { id: user.id, email: user.email, sellerProfileId } }, { headers });
}
export default function SellerDashboardPage() {
  return <section className="seller-dashboard" aria-label="Tableau de bord vendeur">
    <header className="seller-dashboard-header"><h1>Tableau de bord vendeur</h1><p>OPTA Madagascar</p></header>
    <div className="seller-dashboard-content">
      <section className="seller-dashboard-section"><h2>Mes produits</h2><p className="application-note">Vos produits soumis seront affichés après validation.</p><Link className="button button-primary" to="/vendeur/soumettre-produit">Soumettre un produit</Link></section>
      <section className="seller-dashboard-section"><h2>Mes commandes</h2><p className="application-note">Le suivi vendeur sera disponible lorsque le module sécurisé sera activé.</p></section>
    </div>
    <Link className="button button-light" to="/">Retour à l'accueil</Link>
  </section>;
}
