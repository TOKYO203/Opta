import { useActionData, useLoaderData } from "react-router";
import { cloudflareContext } from "../lib/cloudflare-context";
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

export async function loader({ context }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  const runtimeEnv = env as ApplicationEnv;
  return {
    privacyContact: runtimeEnv.OPTA_PRIVACY_CONTACT ?? "",
    intakeConfigured: Boolean(
      runtimeEnv.SUPABASE_URL &&
        runtimeEnv.SUPABASE_ANON_KEY &&
        runtimeEnv.OPTA_PRIVACY_CONTACT,
    ),
  };
}

type SubmissionResult =
  | { ok: true; reference: string }
  | { ok: false; error: string };

export async function action({ request, context }: Route.ActionArgs) {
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
  let response: Response;
  try {
    response = await fetch(
      `${runtimeEnv.SUPABASE_URL}/rest/v1/courier_applications`,
      {
        method: "POST",
        headers: {
          apikey: runtimeEnv.SUPABASE_ANON_KEY,
          Authorization: `Bearer ${runtimeEnv.SUPABASE_ANON_KEY}`,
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
        }),
      },
    );
  } catch {
    console.error("Courier application network submission failed");
    return {
      ok: false,
      error:
        "Votre dossier n'a pas pu être enregistré. Merci de réessayer dans quelques instants.",
    } satisfies SubmissionResult;
  }

  if (!response.ok) {
    console.error("Courier application submission failed", response.status);
    return {
      ok: false,
      error:
        response.status === 409
          ? "Ce dossier semble déjà avoir été enregistré. Vérifiez vos informations avant une nouvelle demande."
          : "Votre dossier n'a pas pu être enregistré. Merci de réessayer dans quelques instants.",
    } satisfies SubmissionResult;
  }

  return { ok: true, reference } satisfies SubmissionResult;
}

export default function CourierApplication() {
  const result = useActionData<SubmissionResult>();
  const { intakeConfigured, privacyContact } = useLoaderData<typeof loader>();

  return (
    <>
      <header className="site-header container">
        <a className="brand" href="/" aria-label="OPTA, accueil">
          OPT<span>A</span>
        </a>
        <nav className="main-nav" aria-label="Navigation principale">
          <a href="/">Accueil</a>
          <a className="nav-cta" href="/vendeurs">Espace vendeurs</a>
        </nav>
      </header>

      <main className="container application-page" id="main-content" tabIndex={-1}>
        <p className="eyebrow"><span className="status-dot" /> Pilote Antananarivo</p>
        <h1>Candidature livreur.</h1>
        <p className="lead">
          Manifestez votre intérêt pour le pilote de livraison à Antananarivo.
          Une pré-candidature ne garantit ni sélection ni mission.
        </p>

        {result?.ok ? (
          <section className="application-success" role="status" aria-live="polite">
            <p className="section-kicker">Pré-candidature enregistrée</p>
            <h2>Votre référence : {result.reference}</h2>
            <p>
              OPTA examinera votre candidature avant toute mission ou activation
              dans l'application.
            </p>
            <a className="button button-primary" href="/">Retour à l'accueil</a>
          </section>
        ) : !intakeConfigured ? (
          <section className="application-error" role="status">
            Le recueil de pré-candidatures n'est pas encore activé : la base
            sécurisée et le contact confidentialité doivent être configurés.
            Aucune donnée ne sera transmise depuis cette page.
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
                  <input name="email" type="email" maxLength={160} autoComplete="email" />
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
                J'accepte que mes informations soient utilisées pour examiner
                cette pré-candidature. <a href="/confidentialite">Lire la notice de confidentialité</a>.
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

      <footer className="site-footer container">
        <strong>OPTA</strong>
        <span>Madagascar · Une sélection utile, sans superflu.</span>
        <span>© 2026 OPTA</span>
      </footer>
    </>
  );
}
