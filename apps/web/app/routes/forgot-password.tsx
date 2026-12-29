import { useState, useRef } from "react";
import { Link, useLoaderData } from "react-router";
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
    return Response.json(
      { error: "Service de réinitialisation non configuré." },
      { status: 503 },
    );
  }

  const formData = await request.formData();
  const email = String(formData.get("email") ?? "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return Response.json({ error: "Adresse email invalide." }, { status: 400 });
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
  return Response.json({ success: true });
}

export default function ForgotPasswordPage() {
  const { configured } = useLoaderData<typeof loader>();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(false);
    setSubmitting(true);

    const formData = new FormData(event.currentTarget);
    const emailValue = String(formData.get("email") ?? "").trim();
    if (!emailValue) {
      setError("Email requis.");
      setSubmitting(false);
      return;
    }

    try {
      const response = await fetch("/mot-de-passe-oublie", {
        method: "POST",
        body: formData,
      });
      const data = await response.json() as { success?: boolean; error?: string };
      if (!response.ok || data.error) {
        setError(data.error || "Demande impossible. Réessayez.");
      } else {
        setSuccess(true);
      }
    } catch {
      setError("Erreur réseau. Réessayez.");
    }
    setSubmitting(false);
  }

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
        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <div className="form-group">
            <label htmlFor="recovery-email">Email *</label>
            <input
              ref={emailRef}
              id="recovery-email"
              type="email"
              name="email"
              required
              autoComplete="email"
              placeholder="votre@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <button type="submit" className="button button-primary" disabled={submitting}>
            {submitting ? "Envoi..." : "Réinitialiser"}
          </button>
        </form>
      )}

      <p className="auth-footer">
        <Link to="/connexion" className="text-link">Retour à la connexion</Link>
      </p>
      <Link className="button button-light" to="/">Retour à l'accueil</Link>
    </main>
  );
}
