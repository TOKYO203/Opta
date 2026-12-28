import { Link, redirect } from "react-router";
import { cloudflareContext } from "../lib/cloudflare-context";
import { getUser, getAuthCookies } from "../lib/auth";
import type { Route } from "./+types/admin-dashboard";

export function meta({}: Route.MetaArgs) {
  return [{ title: "Administration — OPTA Madagascar" }, { name: "description", content: "Panneau d'administration OPTA." }];
}

export async function loader({ context, request }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  const { accessToken } = getAuthCookies(request);
  if (!accessToken) return redirect("/connexion");
  const user = await getUser(env, accessToken);
  if (!user) return redirect("/connexion");
  // Authorization data must be server-controlled app_metadata, never user_metadata.
  if (user.appMetadata?.role !== "admin") return redirect("/");
  return { user: { id: user.id, email: user.email } };
}

export default function AdminDashboardPage() {
  return <section className="admin-dashboard" aria-label="Administration">
    <header className="admin-dashboard-header"><h1>Panneau d'administration</h1><p>OPTA Madagascar</p></header>
    <div className="admin-dashboard-grid">
      <Link className="admin-card" to="/catalogue"><h2>Catalogue</h2><p>Gérer les produits et catégories</p></Link>
      <Link className="admin-card" to="/suivi"><h2>Commandes</h2><p>Suivre et gérer les commandes</p></Link>
      <Link className="admin-card" to="/vendeurs"><h2>Vendeurs</h2><p>Gérer les candidatures et profils</p></Link>
      <Link className="admin-card" to="/livreurs/candidature"><h2>Livreurs</h2><p>Gérer les candidatures et missions</p></Link>
      <Link className="admin-card" to="/confidentialite"><h2>Paramètres</h2><p>Configuration du site</p></Link>
    </div>
    <Link className="button button-light" to="/">Retour à l'accueil</Link>
  </section>;
}
