import { data, useActionData, useLoaderData } from "react-router";
import { cloudflareContext } from "../lib/cloudflare-context";
import { resolveAuthUser, sameOrigin } from "../lib/auth";
import { SiteHeader } from "../components/site-header";
import { SiteFooter } from "../components/site-footer";
import { APPLICATION_STATUS_LABELS } from "../lib/admin-types";
import type { Route } from "./+types/courier-application";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Candidature livreur — OPTA Madagascar" },
    {
      name: "description",
      content:
        "Candidature de livreur pour le pilote OPTA à Antananarivo.",
    },
  ];
}

type ApplicationEnv = Env & {
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
  OPTA_PRIVACY_CONTACT?: string;
};

type ExistingCourierApplication = {
  reference: string;
  status: string;
  created_at: string;
  updated_at: string;
};

export async function loader({ context, request }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  const runtimeEnv = env as ApplicationEnv;
  const { user, accessToken, setCookieHeaders } = await resolveAuthUser(env, request);
  const headers = new Headers();
  for (const cookie of setCookieHeaders) headers.append("Set-Cookie", cookie);

  let existingApplication: ExistingCourierApplication | null = null;
  if (
    user
    && accessToken
    && runtimeEnv.SUPABASE_URL
    && runtimeEnv.SUPABASE_ANON_KEY
  ) {
    try {
      const url = new URL("/rest/v1/courier_applications", runtimeEnv.SUPABASE_URL);
      url.searchParams.set("select", "reference,status,created_at,updated_at");
      url.searchParams.set("applicant_user_id", `eq.${user.id}`);
      url.searchParams.set("order", "created_at.desc");
      url.searchParams.set("limit", "1");
      const response = await fetch(url, {
        headers: {
          apikey: runtimeEnv.SUPABASE_ANON_KEY,
          Authorization: `Bearer ${accessToken}`,
          Accept: "application/json",
        },
      });
      if (response.ok) {
        const rows: unknown = await response.json();
        if (Array.isArray(rows) && rows[0]) {
          existingApplication = rows[0] as ExistingCourierApplication;
        }
      }
    } catch {
      console.error("Courier application lookup failed");
    }
  }

  return data(
    {
      privacyContact: runtimeEnv.OPTA_PRIVACY_CONTACT ?? "",
      intakeConfigured: Boolean(
        runtimeEnv.SUPABASE_URL &&
          runtimeEnv.SUPABASE_ANON_KEY &&
          runtimeEnv.OPTA_PRIVACY_CONTACT,
      ),
      authenticated: Boolean(user),
      email: user?.email ?? "",
      existingApplication,
    },
    { headers },
  );
}

type SubmissionResult =
  | { ok: true; reference: string; linked: boolean }
  | { ok: false; error: string };

export async function action({ request, context }: Route.ActionArgs) {
  if (!sameOrigin(request)) {
    return data(
      { ok: false, error: "Requête refusée." } satisfies SubmissionResult,
      { status: 403 },
    );
  }
  const form = await request.formData();
  const fullName = String(form.get("full_name") ?? "").trim();
  const phone = String(form.get("phone") ?? "").trim();
  const email = String(form.get("email") ?? "").trim();
  const transport = String(form.get("transport") ?? "").trim();
  const zones = String(form.get("zones") ?? "").trim();
  const availability = String(form.get("availability") ?? "").trim();
  const experience = String(form.get("experience") ?? "").trim();
  const website = String(form.get("website") ?? "").trim();
  const consent = form.get("consent") === "on";

  if (website) {
    return {
      ok: false,
      error: "Le formulaire n'a pas pu être traité.",
    } satisfies SubmissionResult;
  }

  if (
    !consent ||
    fullName.length < 2 ||
    fullName.length > 120 ||
    phone.length < 8 ||
    phone.length > 40 ||
    email.length > 160 ||
    (email !== "" && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) ||
    transport.length < 2 ||
    !["motorcycle", "bicycle", "car", "van", "walking"].includes(transport) ||
    zones.length < 3 ||
    zones.length > 500 ||
    availability.length < 2 ||
    availability.length > 500 ||
    experience.length > 1000
  ) {
    return {
      ok: false,
      error: "Veuillez compléter tous les champs obligatoires.",
    } satisfies SubmissionResult;
  }

  const { env } = context.get(cloudflareContext);
  const runtimeEnv = env as ApplicationEnv;
  if (
    !runtimeEnv.SUPABASE_URL ||
    !runtimeEnv.SUPABASE_ANON_KEY ||
    !runtimeEnv.OPTA_PRIVACY_CONTACT
  ) {
    return {
      ok: false,
      error:
        "Le formulaire n'est pas encore relié à l'enregistrement sécurisé. Aucun dossier n'a été transmis.",
    } satisfies SubmissionResult;
  }

  const reference = `LIV-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  const { user, accessToken, setCookieHeaders } = await resolveAuthUser(env, request);
  const headers = new Headers();
  for (const cookie of setCookieHeaders) headers.append("Set-Cookie", cookie);
  const linked = Boolean(user && accessToken);
  const bearer = linked ? accessToken! : runtimeEnv.SUPABASE_ANON_KEY;
  let response: Response;
  try {
    response = await fetch(
      `${runtimeEnv.SUPABASE_URL}/rest/v1/courier_applications`,
      {
        method: "POST",
        headers: {
          apikey: runtimeEnv.SUPABASE_ANON_KEY,
          Authorization: `Bearer ${bearer}`,
          "content-type": "application/json",
          prefer: "return=minimal",
        },
        body: JSON.stringify({
          reference,
          full_name: fullName,
          phone,
          email: email || null,
          transport,
          zones,
          availability,
          experience: experience || null,
          pilot_zone: "Antananarivo",
          consent_given: true,
          consent_at: new Date().toISOString(),
          ...(linked ? { applicant_user_id: user!.id } : {}),
        }),
      },
    );
  } catch {
    console.error("Courier application network submission failed");
    return data(
      {
        ok: false,
        error:
          "Votre dossier n'a pas pu être enregistré. Merci de réessayer dans quelques instants.",
      } satisfies SubmissionResult,
      { headers },
    );
  }

  if (!response.ok) {
    console.error("Courier application submission failed", response.status);
    return data(
      {
        ok: false,
        error:
          response.status === 409
            ? "Ce dossier semble déjà avoir été enregistré. Vérifiez vos informations avant une nouvelle demande."
            : "Votre dossier n'a pas pu être enregistré. Merci de réessayer dans quelques instants.",
      } satisfies SubmissionResult,
      { headers },
    );
  }

  return data({ ok: true, reference, linked } satisfies SubmissionResult, { headers });
}

export default function CourierApplication() {
  const result = useActionData<SubmissionResult>();
  const {
    intakeConfigured,
    privacyContact,
    authenticated,
    email,
    existingApplication,
  } = useLoaderData<typeof loader>();

  return (
    <>
      <SiteHeader />

      <main className="container application-page" id="main-content" tabIndex={-1}>
        <p className="eyebrow"><span className="status-dot" /> Pilote Antananarivo</p>
        <h1>Candidature livreur.</h1>
        <p className="lead">
          Manifestez votre intérêt pour le pilote de livraison à Antananarivo.
          Une pré-candidature ne garantit ni sélection ni mission.
        </p>
        {!authenticated ? (
          <p className="application-note">
            Connectez-vous avant de déposer votre dossier pour le rattacher à
            votre compte et accéder à l'espace livreur après validation.{" "}
            <a href="/connexion?redirect=%2Flivreurs%2Fcandidature">Se connecter</a>.
          </p>
        ) : null}

        {result?.ok ? (
          <section className="application-success" role="status" aria-live="polite">
            <p className="section-kicker">Pré-candidature enregistrée</p>
            <h2>Votre référence : {result.reference}</h2>
            <p>
              OPTA examinera votre candidature avant toute mission ou activation
              dans l'application.
            </p>
            {result.linked ? (
              <p>
                Votre dossier est lié à votre compte : après approbation, votre
                espace livreur sera activé automatiquement.
              </p>
            ) : (
              <p>
                Votre dossier n'est pas lié à un compte. Connectez-vous avant
                de déposer une candidature pour permettre son activation.
              </p>
            )}
            <a className="button button-primary" href="/">Retour à l'accueil</a>
          </section>
        ) : !intakeConfigured ? (
          <section className="application-inactive" role="status">
            Le recueil de pré-candidatures n'est pas encore activé : la base
            sécurisée et le contact confidentialité doivent être configurés.
            Aucune donnée ne sera transmise depuis cette page.
          </section>
        ) : existingApplication ? (
          <section className="application-success" role="status">
            <p className="section-kicker">Candidature existante</p>
            <h2>Référence : {existingApplication.reference}</h2>
            <p>
              Statut : <strong>{APPLICATION_STATUS_LABELS[existingApplication.status] ?? existingApplication.status}</strong>.
            </p>
            <p>
              Cette candidature est déjà rattachée à votre compte. Une nouvelle
              candidature n'est pas nécessaire.
            </p>
            {existingApplication.status === "approved" ? (
              <a className="button button-primary" href="/livreur/tableau-de-bord">
                Ouvrir l'espace livreur
              </a>
            ) : (
              <a className="button button-light" href="/compte">
                Retour à mon compte
              </a>
            )}
          </section>
        ) : (
          <form className="application-form" method="post">
            {result?.error ? (
              <p className="application-error" role="alert">{result.error}</p>
            ) : null}
            <fieldset>
              <legend>Informations personnelles</legend>
              <div className="form-grid">
                <label>
                  Nom complet *
                  <input name="full_name" type="text" required maxLength={120} autoComplete="name" />
                </label>
                <label>
                  Téléphone / WhatsApp *
                  <input name="phone" type="tel" required maxLength={40} autoComplete="tel" />
                </label>
                <label>
                  E-mail
                  <input
                    name="email"
                    type="email"
                    maxLength={160}
                    autoComplete="email"
                    defaultValue={email}
                  />
                </label>
                <label>
                  Moyen de transport *
                  <select name="transport" required defaultValue="">
                    <option value="" disabled>Choisir</option>
                    <option value="motorcycle">Moto</option>
                    <option value="bicycle">Vélo</option>
                    <option value="car">Voiture</option>
                    <option value="van">Camionnette</option>
                    <option value="walking">À pied</option>
                  </select>
                </label>
              </div>
            </fieldset>

            <fieldset>
              <legend>Disponibilité</legend>
              <label>
                Zones desservies *
                <textarea name="zones" required maxLength={500} rows={3} placeholder="Quartiers, communes ou arrondissements précis." />
              </label>
              <label>
                Jours et créneaux disponibles *
                <textarea name="availability" required maxLength={500} rows={3} />
              </label>
              <label>
                Expérience de livraison
                <textarea name="experience" maxLength={1000} rows={4} placeholder="Expérience, connaissance des zones ou missions déjà effectuées." />
              </label>
            </fieldset>

            <label className="honeypot" aria-hidden="true">
              Site web
              <input name="website" type="text" tabIndex={-1} autoComplete="off" />
            </label>

            <div className="application-consent">
              <label>
                <input type="checkbox" name="consent" required />
                <span>
                  J'accepte que mes informations soient utilisées pour examiner
                  cette pré-candidature. <a href="/confidentialite">Lire la notice de confidentialité</a>.
                </span>
              </label>
            </div>
            <button className="button button-primary" type="submit">Envoyer ma candidature</button>
            <p className="application-note">
              Conservation prévue : 12 mois maximum après la clôture du dossier
              si aucun partenariat n'est conclu.
              Contact : <a href={`mailto:${privacyContact}`}>{privacyContact}</a>.
            </p>
          </form>
        )}
      </main>

      <SiteFooter />
    </>
  );
}
