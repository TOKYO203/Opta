import { useState, useRef } from "react";
import { Link, useLoaderData } from "react-router";
import { cloudflareContext } from "../lib/cloudflare-context";
import { getSupabaseAuthConfig } from "../lib/auth";
import { SiteHeader } from "../components/site-header";
import { SiteFooter } from "../components/site-footer";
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
  const config = getSupabaseAuthConfig(env);
  return { configured: !!config, env };
}

export default function ForgotPasswordPage() {
  const { configured, env } = useLoaderData<typeof loader>();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    const form = event.currentTarget;
    const formData = new FormData(form);
    const emailValue = (formData.get("email") as string)?.trim() || "";

    if (!emailValue) {
      setError("Email requis.");
      setSubmitting(false);
      return;
    }

    const config = await getSupabaseAuthConfig(env);
    if (!config) {
      setError("Service non configuré.");
      setSubmitting(false);
      return;
    }

    try {
      const res = await fetch(`${config.url}/auth/v1/recover`, {
        method: "POST",
        headers: {
          apikey: config.anonKey,
          "content-type": "application/json",
        },
        body: JSON.stringify({ email: emailValue }),
      });

      if (!res.ok) {
        const data = (await res.json()) as { error_description?: string; msg?: string };
        setError(data?.error_description || data?.msg || "Erreur lors de la demande.");
        setSubmitting(false);
        return;
      }

      setSuccess(true);
    } catch {
      setError("Erreur réseau. Réessayez.");
    }
    setSubmitting(false);
  }

  return (
    <section className="auth-page" aria-label="Mot de passe oublié">
      <header className="auth-header">
        <h1>Mot de passe oublié</h1>
        <p>Entrez votre email pour réinitialiser votre mot de passe.</p>
      </header>

      {error ? (
        <p className="application-error">{error}</p>
      ) : null}

      {success ? (
        <p className="application-success">
          Un email de réinitialisation a été envoyé si le compte existe.
        </p>
      ) : null}

      {!configured ? (
        <p className="application-note">
          Le service de réinitialisation n'est pas encore configuré.
        </p>
      ) : (
        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <div className="form-group">
            <label>Email *</label>
            <input
              ref={emailRef}
              type="email"
              name="email"
              required
              autoComplete="email"
              placeholder="votre@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <button
            type="submit"
            className="button button-primary"
            disabled={submitting}
          >
            {submitting ? "Envoi..." : "Réinitialiser"}
          </button>
        </form>
      )}

      <p className="auth-footer">
        <Link to="/connexion" className="text-link">
          Retour à la connexion
        </Link>
      </p>

      <Link className="button button-light" to="/">
        Retour à l'accueil
      </Link>
    </section>
  );
}
