import { Form, Link, useActionData, useLoaderData, useNavigation } from "react-router";
import { cloudflareContext } from "../lib/cloudflare-context";
import { getSupabaseAuthConfig, sameOrigin } from "../lib/auth";
import type { Route } from "./+types/forgot-password";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Mot de passe oublié — OPTA Madagascar" },
    { name: "description", content: "Réinitialisez votre mot de passe OPTA." },
    { property: "og:type", content: "website" },
    { property: "og:site_name", content: "OPTA Madagascar" },
    { property: "og:title", content: "Mot de passe oublié — OPTA Madagascar" },
    { name: "twitter:card", content: "summary" },
  ];
}

export async function loader({ context }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  return { configured: !!getSupabaseAuthConfig(env) };
}

export async function action({ context, request }: Route.ActionArgs) {
  if (!sameOrigin(request)) return Response.json({ error: "Requête refusée." }, { status: 403 });
  const { env } = context.get(cloudflareContext);
  const config = getSupabaseAuthConfig(env);
  if (!config) {
    return { error: "Service de réinitialisation non configuré." };
  }

  const formData = await request.formData();
  const email = String(formData.get("email") ?? "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return { error: "Adresse email invalide." };
  }

  try {
    const redirectTo = `${new URL(request.url).origin}/definir-mot-de-passe`;
    await fetch(`${config.url}/auth/v1/recover`, {
      method: "POST",
      headers: {
        apikey: config.anonKey,
        "content-type": "application/json",
      },
      body: JSON.stringify({ email, redirect_to: redirectTo }),
    });
  } catch {
    // Keep the public response generic to avoid account enumeration.
  }

  // Do not disclose whether the address exists in Supabase.
  return { success: true };
}

export default function ForgotPasswordPage() {
  const { configured } = useLoaderData<typeof loader>();
  const actionData = useActionData() as { error?: string; success?: boolean } | undefined;
  const navigation = useNavigation();
  const error = actionData?.error ?? null;
  const success = Boolean(actionData?.success);
  const submitting = navigation.state === "submitting";

  return (
    <main className="auth-page" id="main-content" tabIndex={-1} aria-label="Mot de passe oublié">
      <Link className="brand auth-brand" to="/" aria-label="OPTA, accueil">
        OPT<span>A</span>
      </Link>
      <header className="auth-header">
        <h1>Mot de passe oublié</h1>
        <p>Entrez votre email pour réinitialiser votre mot de passe.</p>
      </header>

      {error ? <p className="application-error" role="alert">{error}</p> : null}
      {success ? (
        <p className="application-success">
          Si un compte correspond à cette adresse, un email de réinitialisation sera envoyé.
        </p>
      ) : null}

      {!configured ? (
        <p className="application-note">
          Le service de réinitialisation n'est pas encore configuré.
        </p>
      ) : (
        <Form method="post" action="/mot-de-passe-oublie" className="auth-form" noValidate>
          <div className="form-group">
            <label htmlFor="recovery-email">Email *</label>
            <input
              id="recovery-email"
              type="email"
              name="email"
              required
              autoComplete="email"
              placeholder="votre@email.com"
            />
          </div>

          <button type="submit" className="button button-primary" disabled={submitting}>
            {submitting ? "Envoi..." : "Réinitialiser"}
          </button>
        </Form>
      )}

      <p className="auth-footer">
        <Link to="/connexion" className="text-link">Retour à la connexion</Link>
      </p>
      <Link className="button button-light" to="/">Retour à l'accueil</Link>
    </main>
  );
}
