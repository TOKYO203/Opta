import { Form, Link, redirect, useActionData, useLoaderData, useNavigation } from "react-router";
import { cloudflareContext } from "../lib/cloudflare-context";
import { signUp, signIn, getAuthCookies, setAuthCookies, getSupabaseAuthConfig, sameOrigin, getUser } from "../lib/auth";
import { getProfile } from "../lib/profiles";
import type { Route } from "./+types/register";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Inscription — OPTA Madagascar" },
    { name: "description", content: "Créez votre compte OPTA." },
    { property: "og:type", content: "website" },
    { property: "og:site_name", content: "OPTA Madagascar" },
    { property: "og:title", content: "Inscription — OPTA Madagascar" },
    { name: "twitter:card", content: "summary" },
  ];
}

export async function loader({ context, request }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  const { accessToken } = getAuthCookies(request);
  if (accessToken) {
    const user = await getUser(env, accessToken);
    if (user) return redirect("/compte");
  }
  const config = getSupabaseAuthConfig(env);
  return { configured: !!config };
}

export async function action({ context, request }: Route.ActionArgs) {
  if (!sameOrigin(request)) return Response.json({ error: "Requête refusée." }, { status: 403 });
  const { env } = context.get(cloudflareContext);
  const formData = await request.formData();
  const email = (formData.get("email") as string)?.trim() || "";
  const password = (formData.get("password") as string) || "";
  const displayName = (formData.get("display_name") as string)?.trim() || "";

  if (!email || !password) {
    return { error: "Email et mot de passe requis." };
  }

  if (password.length < 8) {
    return { error: "Le mot de passe doit contenir au moins 8 caractères." };
  }

  const result = await signUp(env, email, password, displayName);
  if (!result.ok) {
    return { error: result.error };
  }

  // Auto-sign in after registration
  const signInResult = await signIn(env, email, password);
  if (signInResult.ok) {
    const profile = await getProfile(env, signInResult.session.accessToken, signInResult.session.user.id);
    const cookies = setAuthCookies(signInResult.session, profile?.role);
    const headers: [string, string][] = cookies.map((c) => ["Set-Cookie", c]);
    return redirect("/compte", { headers });
  }

  return { error: "Compte créé. Veuillez vous connecter." };
}

export default function RegisterPage() {
  const { configured } = useLoaderData<typeof loader>();
  const actionData = useActionData() as { error?: string } | undefined;
  const navigation = useNavigation();
  const error = actionData?.error ?? null;
  const submitting = navigation.state === "submitting";

  return (
    <main className="auth-page" id="main-content" tabIndex={-1} aria-label="Inscription">
      <Link className="brand auth-brand" to="/" aria-label="OPTA, accueil">
        OPT<span>A</span>
      </Link>
      <header className="auth-header">
        <h1>Inscription</h1>
        <p>Créez votre compte OPTA.</p>
      </header>

      {error ? (
        <p className="application-error" role="alert">{error}</p>
      ) : null}

      {!configured ? (
        <p className="application-note">
          Le service d'inscription n'est pas encore configuré. Contactez-nous
          pour créer un compte.
        </p>
      ) : (
        <Form method="post" action="/inscription" className="auth-form" noValidate>
          <div className="form-group">
            <label htmlFor="register-name">Nom complet</label>
            <input
              id="register-name"
              type="text"
              name="display_name"
              autoComplete="name"
              placeholder="Votre nom"
            />
          </div>

          <div className="form-group">
            <label htmlFor="register-email">Email *</label>
            <input
              id="register-email"
              type="email"
              name="email"
              required
              autoComplete="email"
              placeholder="votre@email.com"
            />
          </div>

          <div className="form-group">
            <label htmlFor="register-password">Mot de passe *</label>
            <input
              id="register-password"
              type="password"
              name="password"
              required
              minLength={8}
              autoComplete="new-password"
            />
          </div>

          <button
            type="submit"
            className="button button-primary"
            disabled={submitting}
          >
            {submitting ? "Création..." : "Créer mon compte"}
          </button>
        </Form>
      )}

      <p className="auth-footer">
        Déjà un compte ?{" "}
        <Link to="/connexion" className="text-link">
          Se connecter
        </Link>
      </p>

      <Link className="button button-light" to="/">
        Retour à l'accueil
      </Link>
    </main>
  );
}
