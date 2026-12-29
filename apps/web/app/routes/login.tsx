import { useState, useRef } from "react";
import { Link, useLoaderData, redirect } from "react-router";
import { cloudflareContext } from "../lib/cloudflare-context";
import { signIn, setAuthCookies, getSupabaseAuthConfig, sameOrigin, safeInternalRedirect } from "../lib/auth";
import { getProfile } from "../lib/profiles";
import type { Route } from "./+types/login";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Connexion — OPTA Madagascar" },
    { name: "description", content: "Connectez-vous à votre compte OPTA." },
    { property: "og:type", content: "website" },
    { property: "og:site_name", content: "OPTA Madagascar" },
    { property: "og:title", content: "Connexion — OPTA Madagascar" },
    { name: "twitter:card", content: "summary" },
  ];
}

export async function loader({ context, request }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  const config = getSupabaseAuthConfig(env);
  const url = new URL(request.url);
  return {
    configured: !!config,
    redirectTo: safeInternalRedirect(url.searchParams.get("redirect")),
  };
}

export async function action({ context, request }: Route.ActionArgs) {
  if (!sameOrigin(request)) return Response.json({ error: "Requête refusée." }, { status: 403 });
  const { env } = context.get(cloudflareContext);
  const formData = await request.formData();
  const email = (formData.get("email") as string)?.trim() || "";
  const password = (formData.get("password") as string) || "";
  const redirectTo = safeInternalRedirect(formData.get("redirectTo"));

  if (!email || !password) {
    return Response.json({ error: "Email et mot de passe requis." }, { status: 400 });
  }

  const result = await signIn(env, email, password);
  if (!result.ok) {
    return Response.json({ error: result.error }, { status: 401 });
  }

  const profile = await getProfile(env, result.session.accessToken, result.session.user.id);
  const cookies = setAuthCookies(result.session, profile?.role);
  const headers: [string, string][] = cookies.map((c) => ["Set-Cookie", c]);
  return redirect(redirectTo ?? "/compte", { headers });
}

export default function LoginPage() {
  const { configured, redirectTo } = useLoaderData<typeof loader>();
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    const form = event.currentTarget;
    const formData = new FormData(form);
    const email = (formData.get("email") as string)?.trim() || "";
    const password = (formData.get("password") as string) || "";

    if (!email || !password) {
      setError("Email et mot de passe requis.");
      setSubmitting(false);
      return;
    }

    const result = await fetch("/connexion", {
      method: "POST",
      body: formData,
    });

    if (result.redirected) {
      window.location.assign(result.url);
      return;
    }
    const contentType = result.headers.get("content-type") || "";
    const data = contentType.includes("application/json")
      ? await result.json() as { error?: string }
      : { error: "Réponse inattendue du serveur. Réessayez." };
    setError(data.error || "Connexion impossible.");
    setSubmitting(false);
  }

  return (
    <main className="auth-page" id="main-content" tabIndex={-1} aria-label="Connexion">
      <Link className="brand auth-brand" to="/" aria-label="OPTA, accueil">
        OPT<span>A</span>
      </Link>
      <header className="auth-header">
        <h1>Connexion</h1>
        <p>Accédez à votre compte OPTA.</p>
      </header>

      {error ? (
        <p className="application-error" role="alert">{error}</p>
      ) : null}

      {!configured ? (
        <p className="application-note">
          Le service de connexion n'est pas encore configuré. Contactez-nous
          pour créer un compte.
        </p>
      ) : (
        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <input type="hidden" name="redirectTo" value={redirectTo ?? ""} />
          <div className="form-group">
            <label htmlFor="login-email">Email *</label>
            <input
              id="login-email"
              ref={emailRef}
              type="email"
              name="email"
              required
              autoComplete="email"
              placeholder="votre@email.com"
            />
          </div>

          <div className="form-group">
            <label htmlFor="login-password">Mot de passe *</label>
            <input
              id="login-password"
              ref={passwordRef}
              type="password"
              name="password"
              required
              minLength={8}
              autoComplete="current-password"
            />
          </div>

          <button
            type="submit"
            className="button button-primary"
            disabled={submitting}
          >
            {submitting ? "Connexion..." : "Se connecter"}
          </button>
        </form>
      )}

      <p className="auth-footer">
        <Link to="/mot-de-passe-oublie" className="text-link">
          Mot de passe oublié ?
        </Link>
      </p>

      <p className="auth-footer">
        Pas encore de compte ?{" "}
        <Link to="/inscription" className="text-link">
          Créer un compte
        </Link>
      </p>

      <Link className="button button-light" to="/">
        Retour à l'accueil
      </Link>
    </main>
  );
}
