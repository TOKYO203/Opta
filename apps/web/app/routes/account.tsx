import { Link, useLoaderData, redirect, data } from "react-router";
import { cloudflareContext } from "../lib/cloudflare-context";
import { resolveAuthUser, getAuthCookies, clearAuthCookies, signOut, sameOrigin } from "../lib/auth";
import { getProfile } from "../lib/profiles";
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
  return data({ user, profile, configured: true }, { headers });
}

export async function action({ context, request }: Route.ActionArgs) {
  if (!sameOrigin(request)) return Response.redirect(new URL("/compte", request.url), 303);
  const { env } = context.get(cloudflareContext);
  const formData = await request.formData();
  const action = formData.get("action");

  if (action === "logout") {
    const { accessToken } = getAuthCookies(request);
    if (accessToken) {
      await signOut(env, accessToken);
    }
    const headers: [string, string][] = clearAuthCookies().map((c) => ["Set-Cookie", c]);
    return redirect("/", { headers });
  }

  return redirect("/compte");
}

export default function AccountPage() {
  const { user, profile } = useLoaderData<typeof loader>();

  return (
    <section className="account-page" aria-label="Mon compte">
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
        ) : profile?.role === "customer" ? (
          <section className="account-section">
            <h2>Vendre sur OPTA</h2>
            <p className="application-note">
              Vous souhaitez proposer des produits ? Déposez une candidature
              vendeur depuis votre compte.
            </p>
            <Link className="button button-light" to="/vendeurs/candidature">
              Déposer une candidature
            </Link>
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
    </section>
  );
}
