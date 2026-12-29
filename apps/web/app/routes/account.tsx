import { Link, useLoaderData, redirect, data } from "react-router";
import { cloudflareContext } from "../lib/cloudflare-context";
import {
  resolveAuthUser,
  clearAuthCookies,
  sameOrigin,
  sessionHintCookieForRole,
  revokeCurrentSession,
} from "../lib/auth";
import { getProfile } from "../lib/profiles";
import { SiteHeader } from "../components/site-header";
import { SiteFooter } from "../components/site-footer";
import type { Route } from "./+types/account";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Mon compte — OPTA Madagascar" },
    { name: "description", content: "Gérez votre compte et vos commandes OPTA." },
    { property: "og:type", content: "website" },
    { property: "og:site_name", content: "OPTA Madagascar" },
    { property: "og:title", content: "Mon compte — OPTA Madagascar" },
    { name: "twitter:card", content: "summary" },
  ];
}

export async function loader({ context, request }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  const { user, accessToken, setCookieHeaders } = await resolveAuthUser(env, request);
  if (!user) {
    const headers: [string, string][] = setCookieHeaders.map((cookie) => ["Set-Cookie", cookie]);
    return redirect("/connexion", { headers });
  }

  const headers = new Headers();
  for (const cookie of setCookieHeaders) headers.append("Set-Cookie", cookie);
  const profile = accessToken ? await getProfile(env, accessToken, user.id) : null;
  if (profile) headers.append("Set-Cookie", sessionHintCookieForRole(profile.role));
  return data({ user, profile, configured: true }, { headers });
}

export async function action({ context, request }: Route.ActionArgs) {
  if (!sameOrigin(request)) return Response.redirect(new URL("/compte", request.url), 303);
  const { env } = context.get(cloudflareContext);
  const formData = await request.formData();
  const action = formData.get("action");

  if (action === "logout") {
    await revokeCurrentSession(env, request);
    const headers: [string, string][] = clearAuthCookies().map((c) => ["Set-Cookie", c]);
    return redirect("/", { headers });
  }

  return redirect("/compte");
}

export default function AccountPage() {
  const { user, profile } = useLoaderData<typeof loader>();

  return (
    <>
      <SiteHeader />
      <main className="account-page" id="main-content" tabIndex={-1} aria-label="Mon compte">
        <header className="account-header">
          <h1>Mon compte</h1>
          <p>Bienvenue, {user.userMetadata?.display_name || user.email}.</p>
        </header>

        <div className="account-sections">
          <section className="account-section">
            <h2>Informations personnelles</h2>
            <div className="account-info">
              <p><strong>Email :</strong> {user.email}</p>
              <p><strong>Nom :</strong> {user.userMetadata?.display_name || "Non renseigné"}</p>
            </div>
          </section>

          {profile?.role === "seller" && profile.seller_profile_id ? (
            <section className="account-section">
              <h2>Espace vendeur</h2>
              <p className="application-note">
                Gérez votre profil vendeur, préparez vos produits et suivez leur
                validation administrative.
              </p>
              <Link className="button button-primary" to="/vendeur/tableau-de-bord">
                Ouvrir l'espace vendeur
              </Link>
            </section>
          ) : null}

          {profile?.role === "courier" && profile.courier_application_id ? (
            <section className="account-section">
              <h2>Espace livreur</h2>
              <p className="application-note">
                Consultez vos missions attribuées, préparez vos livraisons et
                mettez à jour leur statut.
              </p>
              <Link className="button button-primary" to="/livreur/tableau-de-bord">
                Ouvrir l'espace livreur
              </Link>
            </section>
          ) : null}

          {profile?.role === "customer" ? (
            <section className="account-section">
              <h2>Partenariats</h2>
              <p className="application-note">
                Vous souhaitez proposer des produits ou effectuer des livraisons ?
                Déposez une candidature depuis votre compte pour lier votre dossier.
              </p>
              <div className="account-actions">
                <Link className="button button-light" to="/vendeurs/candidature">
                  Candidature vendeur
                </Link>
                <Link className="button button-light" to="/livreurs/candidature">
                  Candidature livreur
                </Link>
              </div>
            </section>
          ) : null}

          <section className="account-section">
            <h2>Mes commandes</h2>
            <p className="application-note">
              Retrouvez les commandes rattachées à votre compte, leurs articles,
              leur montant et leur statut.
            </p>
            <Link className="button button-primary" to="/historique-commandes">
              Voir mes commandes
            </Link>
          </section>

          <section className="account-section">
            <h2>Actions</h2>
            <form method="post">
              <input type="hidden" name="action" value="logout" />
              <button type="submit" className="button button-light">
                Se déconnecter
              </button>
            </form>
          </section>
        </div>

        <Link className="button button-light" to="/">
          Retour à l'accueil
        </Link>
      </main>
      <SiteFooter />
    </>
  );
}
