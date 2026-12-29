import { useEffect, useState } from "react";
import { Link, redirect, useLoaderData } from "react-router";
import { cloudflareContext } from "../lib/cloudflare-context";
import {
  getSupabaseAuthConfig,
  sameOrigin,
  setAuthCookies,
  setPasswordWithSession,
} from "../lib/auth";
import { getProfile } from "../lib/profiles";
import type { Route } from "./+types/set-password";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Définir le mot de passe — OPTA Madagascar" },
    { name: "description", content: "Finalisez la création de votre compte OPTA." },
    { name: "robots", content: "noindex" },
  ];
}

export async function loader({ context }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  return { configured: !!getSupabaseAuthConfig(env) };
}

export async function action({ context, request }: Route.ActionArgs) {
  if (!sameOrigin(request)) {
    return Response.json({ error: "Requête refusée." }, { status: 403 });
  }

  const { env } = context.get(cloudflareContext);
  const formData = await request.formData();
  const accessToken = String(formData.get("access_token") ?? "").trim();
  const refreshToken = String(formData.get("refresh_token") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirm_password") ?? "");

  if (!accessToken || !refreshToken) {
    return Response.json(
      { error: "Le lien est invalide ou expiré. Demandez un nouveau lien." },
      { status: 400 },
    );
  }
  if (password.length < 8 || password.length > 128) {
    return Response.json(
      { error: "Le mot de passe doit contenir entre 8 et 128 caractères." },
      { status: 400 },
    );
  }
  if (password !== confirmPassword) {
    return Response.json(
      { error: "Les deux mots de passe ne correspondent pas." },
      { status: 400 },
    );
  }

  const result = await setPasswordWithSession(env, accessToken, refreshToken, password);
  if (!result.ok) return Response.json({ error: result.error }, { status: 400 });

  const profile = await getProfile(env, result.session.accessToken, result.session.user.id);
  const role = profile?.role;
  const destination =
    role === "admin"
      ? "/admin"
      : role === "seller"
        ? "/vendeur/tableau-de-bord"
        : role === "courier"
          ? "/livreur/tableau-de-bord"
          : "/compte";
  const cookies = setAuthCookies(result.session, role);
  return redirect(destination, {
    headers: cookies.map((cookie) => ["Set-Cookie", cookie] as [string, string]),
  });
}

export default function SetPasswordPage() {
  const { configured } = useLoaderData<typeof loader>();
  const [tokens, setTokens] = useState<{ accessToken: string; refreshToken: string } | null>(null);
  const [checked, setChecked] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const queryParams = new URLSearchParams(window.location.search);
    const accessToken =
      hashParams.get("access_token") ||
      queryParams.get("access_token") ||
      "";
    const refreshToken =
      hashParams.get("refresh_token") ||
      queryParams.get("refresh_token") ||
      "";
    if (accessToken || refreshToken) {
      window.history.replaceState(null, "", window.location.pathname);
    }
    if (accessToken && refreshToken) {
      setTokens({ accessToken, refreshToken });
    }
    setChecked(true);
  }, []);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!tokens) {
      setError("Le lien est invalide ou expiré. Demandez un nouveau lien.");
      return;
    }

    const formData = new FormData(event.currentTarget);
    const password = String(formData.get("password") ?? "");
    const confirmPassword = String(formData.get("confirm_password") ?? "");
    if (password.length < 8 || password.length > 128) {
      setError("Le mot de passe doit contenir entre 8 et 128 caractères.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Les deux mots de passe ne correspondent pas.");
      return;
    }

    setSubmitting(true);
    const body = new FormData();
    body.append("access_token", tokens.accessToken);
    body.append("refresh_token", tokens.refreshToken);
    body.append("password", password);
    body.append("confirm_password", confirmPassword);
    try {
      const response = await fetch("/definir-mot-de-passe", { method: "POST", body });
      if (response.redirected) {
        window.location.assign(response.url);
        return;
      }
      const contentType = response.headers.get("content-type") || "";
      const data = contentType.includes("application/json")
        ? (await response.json()) as { error?: string }
        : { error: "Réponse inattendue du serveur. Réessayez." };
      setError(data.error || "Impossible de définir le mot de passe.");
    } catch {
      setError("Erreur réseau. Réessayez.");
    }
    setSubmitting(false);
  }

  return (
    <main className="auth-page" id="main-content" tabIndex={-1} aria-label="Définir le mot de passe">
      <Link className="brand auth-brand" to="/" aria-label="OPTA, accueil">
        OPT<span>A</span>
      </Link>
      <header className="auth-header">
        <h1>Définir le mot de passe</h1>
        <p>Finalisez la création de votre compte OPTA.</p>
      </header>

      {error ? (
        <p className="application-error" role="alert">{error}</p>
      ) : null}

      {!configured ? (
        <p className="application-note">
          Le service d'authentification n'est pas encore configuré.
        </p>
      ) : !checked ? (
        <p className="application-note">Vérification du lien…</p>
      ) : !tokens ? (
        <section className="application-inactive" role="status">
          <p>Le lien est incomplet ou expiré.</p>
          <p>
            <Link className="text-link" to="/mot-de-passe-oublie">
              Demander un nouveau lien
            </Link>
          </p>
        </section>
      ) : (
        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <div className="form-group">
            <label htmlFor="new-password">Nouveau mot de passe *</label>
            <input
              id="new-password"
              type="password"
              name="password"
              required
              minLength={8}
              maxLength={128}
              autoComplete="new-password"
            />
          </div>
          <div className="form-group">
            <label htmlFor="confirm-password">Confirmer le mot de passe *</label>
            <input
              id="confirm-password"
              type="password"
              name="confirm_password"
              required
              minLength={8}
              maxLength={128}
              autoComplete="new-password"
            />
          </div>
          <p className="application-note">8 caractères minimum.</p>
          <button className="button button-primary" type="submit" disabled={submitting}>
            {submitting ? "Enregistrement..." : "Définir le mot de passe"}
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
