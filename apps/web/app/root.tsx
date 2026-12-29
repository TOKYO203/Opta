import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
} from "react-router";
import type { ReactNode } from "react";
import type { Route } from "./+types/root";
import { cloudflareContext } from "./lib/cloudflare-context";
import { loadHeaderCategories } from "./lib/supabase";
import { AuthRecoveryRedirect } from "./components/auth-recovery-redirect";
import "./app.css";
import "./marketplace.css";

export async function loader({ context, request }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  const pathname = new URL(request.url).pathname;
  if (
    pathname.startsWith("/media")
    || pathname.startsWith("/admin")
    || pathname === "/healthz"
  ) {
    return { headerCategories: [] };
  }
  return { headerCategories: await loadHeaderCategories(env) };
}

export function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content="#102a27" />
        <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
        <Meta />
        <Links />
      </head>
      <body>
        <a className="skip-link" href="#main-content">Aller au contenu principal</a>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  return (
    <>
      <AuthRecoveryRedirect />
      <Outlet />
    </>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  let title = "Une erreur est survenue";
  let description = "La page n'a pas pu être affichée. Réessayez dans quelques instants.";

  if (isRouteErrorResponse(error) && error.status === 404) {
    title = "Page introuvable";
    description = "Cette adresse ne correspond à aucune page OPTA.";
  }

  return (
    <main className="error-page" id="main-content" tabIndex={-1}>
      <a className="brand" href="/">OPT<span>A</span></a>
      <p className="eyebrow">OPTA · Madagascar</p>
      <h1>{title}</h1>
      <p>{description}</p>
      <a className="button button-primary" href="/">Retour à l'accueil</a>
    </main>
  );
}
