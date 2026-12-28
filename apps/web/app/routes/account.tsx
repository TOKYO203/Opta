import { Link, useLoaderData, redirect } from "react-router";
import { cloudflareContext } from "../lib/cloudflare-context";
import { resolveAuthUser, getAuthCookies, clearAuthCookies, signOut, sameOrigin } from "../lib/auth";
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
  const { user, setCookieHeaders } = await resolveAuthUser(env, request);
  if (!user) {
    const headers: [string, string][] = setCookieHeaders.map((cookie) => ["Set-Cookie", cookie]);
    return redirect("/connexion", { headers });
  }

  const headers: [string, string][] = setCookieHeaders.map((cookie) => ["Set-Cookie", cookie]);
  return Response.json({ user, configured: true }, { headers: Object.fromEntries(headers) });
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
  const { user } = useLoaderData<typeof loader>();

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

        <section className="account-section">
          <h2>Mes commandes</h2>
          <p className="application-note">
            Vos commandes récentes apparaîtront ici. Le suivi sécurisé sera disponible lorsque les commandes seront activées.
          </p>
          <Link className="button button-primary" to="/suivi">
            Suivre une commande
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
