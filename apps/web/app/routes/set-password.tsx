import { useEffect, useState } from "react";
import { Form, Link, redirect, useActionData, useLoaderData, useNavigation } from "react-router";
import { cloudflareContext } from "../lib/cloudflare-context";
import {
  getSupabaseAuthConfig,
  sameOrigin,
  setAuthCookies,
  setPasswordWithSession,
} from "../lib/auth";
import { hasAuthTokens, readAuthHashParams, recoveryErrorMessage } from "../lib/recovery";
import { getProfile } from "../lib/profiles";
import type { Route } from "./+types/set-password";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Définir le mot de passe — OPTA Madagascar" },
    { name: "description", content: "Définissez un nouveau mot de passe pour votre compte OPTA." },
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
  const flow = String(formData.get("flow") ?? "recovery");

  if (!accessToken || !refreshToken) {
    return { error: "Le lien est invalide ou expiré. Demandez un nouveau lien." };
  }
  if (password.length < 8 || password.length > 128) {
    return { error: "Le mot de passe doit contenir entre 8 et 128 caractères." };
  }
  if (password !== confirmPassword) {
    return { error: "Les deux mots de passe ne correspondent pas." };
  }

  const result = await setPasswordWithSession(env, accessToken, refreshToken, password);
  if (!result.ok) return { error: result.error };

  if (flow !== "invite") {
    // The password has been changed. Do not keep a recovery session signed in:
    // the user explicitly authenticates with the new password.
    return redirect("/connexion?reset=success");
  }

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
  const actionData = useActionData() as { error?: string } | undefined;
  const navigation = useNavigation();
  const actionError = actionData?.error ?? null;
  const submitting = navigation.state === "submitting";
  const [tokens, setTokens] = useState<{ accessToken: string; refreshToken: string } | null>(null);
  const [flow, setFlow] = useState<"recovery" | "invite">("recovery");
  const [linkError, setLinkError] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    const params = readAuthHashParams(window.location.search, window.location.hash);
    const linkMessage = recoveryErrorMessage(params);
    if (linkMessage) {
      setLinkError(linkMessage);
    } else if (hasAuthTokens(params)) {
      setTokens({ accessToken: params.accessToken, refreshToken: params.refreshToken });
      setFlow(params.type === "invite" ? "invite" : "recovery");
    }
    if (params.accessToken || params.refreshToken || linkMessage) {
      window.history.replaceState(null, "", window.location.pathname);
    }
    setChecked(true);
  }, []);

  return (
    <main className="auth-page" id="main-content" tabIndex={-1} aria-label="Définir le mot de passe">
      <Link className="brand auth-brand" to="/" aria-label="OPTA, accueil">
        OPT<span>A</span>
      </Link>
      <header className="auth-header">
        <h1>Définir le mot de passe</h1>
        <p>Définissez un nouveau mot de passe pour votre compte OPTA.</p>
      </header>

      {actionError ? (
        <div className="application-error" role="alert">
          <p>{actionError}</p>
          <p>
            <Link className="text-link" to="/mot-de-passe-oublie">
              Demander un nouveau lien
            </Link>
          </p>
        </div>
      ) : null}

      {!configured ? (
        <p className="application-note">
          Le service d'authentification n'est pas encore configuré.
        </p>
      ) : !checked ? (
        <p className="application-note">Vérification du lien…</p>
      ) : linkError ? (
        <section className="application-inactive" role="status">
          <p>{linkError}</p>
          <p>
            <Link className="text-link" to="/mot-de-passe-oublie">
              Demander un nouveau lien
            </Link>
          </p>
        </section>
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
        <Form method="post" action="/definir-mot-de-passe" className="auth-form" noValidate>
          <input type="hidden" name="flow" value={flow} />
          <input type="hidden" name="access_token" value={tokens.accessToken} />
          <input type="hidden" name="refresh_token" value={tokens.refreshToken} />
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
        </Form>
      )}

      <p className="auth-footer">
        <Link to="/connexion" className="text-link">Retour à la connexion</Link>
      </p>
      <Link className="button button-light" to="/">Retour à l'accueil</Link>
    </main>
  );
}
