import { Form, Link, redirect, useActionData, useLoaderData, useNavigation } from "react-router";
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
    resetSuccess: url.searchParams.get("reset") === "success",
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
    return { error: "Email et mot de passe requis." };
  }

  const result = await signIn(env, email, password);
  if (!result.ok) {
    return { error: result.error };
  }

  const profile = await getProfile(env, result.session.accessToken, result.session.user.id);
  const cookies = setAuthCookies(result.session, profile?.role);
  const headers: [string, string][] = cookies.map((c) => ["Set-Cookie", c]);
  return redirect(redirectTo ?? "/compte", { headers });
}

export default function LoginPage() {
  const { configured, redirectTo, resetSuccess } = useLoaderData<typeof loader>();
  const actionData = useActionData() as { error?: string } | undefined;
  const navigation = useNavigation();
  const error = actionData?.error ?? null;
  const submitting = navigation.state === "submitting";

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
      {resetSuccess ? (
        <p className="auth-success" role="status">
          Votre mot de passe a été défini. Vous pouvez maintenant vous connecter avec votre nouveau mot de passe.
        </p>
      ) : null}

      {!configured ? (
        <p className="application-note">
          Le service de connexion n'est pas encore configuré. Contactez-nous
          pour créer un compte.
        </p>
      ) : (
        <Form method="post" action="/connexion" className="auth-form" noValidate>
          <input type="hidden" name="redirectTo" value={redirectTo ?? ""} />
          <div className="form-group">
            <label htmlFor="login-email">Email *</label>
            <input
              id="login-email"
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
        </Form>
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
