import { useActionData, useLoaderData } from "react-router";
import { cloudflareContext } from "../lib/cloudflare-context";
import type { Route } from "./+types/seller-application";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Candidature vendeur — OPTA Madagascar" },
    {
      name: "description",
      content:
        "Soumettre une candidature vendeuse ou vendeur pour le pilote OPTA à Antananarivo.",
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
  const businessName = String(form.get("business_name") ?? "").trim();
  const contactName = String(form.get("contact_name") ?? "").trim();
  const phone = String(form.get("phone") ?? "").trim();
  const email = String(form.get("email") ?? "").trim();
  const activity = String(form.get("activity") ?? "").trim();
  const productTypes = String(form.get("product_types") ?? "").trim();
  const originDescription = String(form.get("origin_description") ?? "").trim();
  const stockCapacity = String(form.get("stock_capacity") ?? "").trim();
  const notes = String(form.get("notes") ?? "").trim();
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
    businessName.length < 2 ||
    businessName.length > 120 ||
    contactName.length < 2 ||
    contactName.length > 120 ||
    phone.length < 8 ||
    phone.length > 40 ||
    email.length > 160 ||
    activity.length < 2 ||
    activity.length > 40 ||
    productTypes.length < 3 ||
    productTypes.length > 240 ||
    originDescription.length < 3 ||
    originDescription.length > 1000 ||
    stockCapacity.length < 2 ||
    stockCapacity.length > 500 ||
    notes.length > 1500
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

  const reference = `VND-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  let response: Response;
  try {
    response = await fetch(
      `${runtimeEnv.SUPABASE_URL}/rest/v1/seller_applications`,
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
          business_name: businessName,
          contact_name: contactName,
          phone,
          email: email || null,
          activity,
          product_types: productTypes,
          origin_description: originDescription,
          stock_capacity: stockCapacity,
          notes: notes || null,
          pilot_zone: "Antananarivo",
          consent_given: true,
          consent_at: new Date().toISOString(),
        }),
      },
    );
  } catch {
    console.error("Seller application network submission failed");
    return {
      ok: false,
      error:
        "Votre dossier n'a pas pu être enregistré. Merci de réessayer dans quelques instants.",
    } satisfies SubmissionResult;
  }

  if (!response.ok) {
    console.error("Seller application submission failed", response.status);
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

export default function SellerApplication() {
  const result = useActionData<SubmissionResult>();
  const { intakeConfigured, privacyContact } = useLoaderData<typeof loader>();

  return (
    <>
      <header className="site-header container">
        <a className="brand" href="/" aria-label="OPTA, accueil">
          OPT<span>A</span>
        </a>
        <nav className="main-nav" aria-label="Navigation principale">
          <a href="/vendeurs">Espace vendeurs</a>
          <a className="nav-cta" href="/catalogue">Voir le catalogue</a>
        </nav>
      </header>

      <main className="container application-page" id="main-content" tabIndex={-1}>
        <a className="text-link application-back" href="/vendeurs">← Retour à l'espace vendeurs</a>
        <p className="eyebrow"><span className="status-dot" /> Pilote Antananarivo</p>
        <h1>Candidature vendeur.</h1>
        <p className="lead">
          Manifestez votre intérêt pour le pilote. Ce formulaire n'est pas un
          contrat et ne garantit ni acceptation ni publication.
        </p>

        {result?.ok ? (
          <section className="application-success" role="status" aria-live="polite">
            <p className="section-kicker">Pré-candidature enregistrée</p>
            <h2>Votre référence : {result.reference}</h2>
            <p>
              Cette référence permet de retrouver votre candidature.
              OPTA examinera les informations et vous contactera avant toute
              proposition de partenariat.
            </p>
            <a className="button button-primary" href="/vendeurs">Retour à l'espace vendeurs</a>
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
              <legend>Votre activité</legend>
              <div className="form-grid">
                <label>
                  Nom de l'activité *
                  <input name="business_name" type="text" required maxLength={120} autoComplete="organization" />
                </label>
                <label>
                  Nom du responsable *
                  <input name="contact_name" type="text" required maxLength={120} autoComplete="name" />
                </label>
                <label>
                  Téléphone / WhatsApp *
                  <input name="phone" type="tel" required maxLength={40} autoComplete="tel" />
                </label>
                <label>
                  E-mail
                  <input name="email" type="email" maxLength={160} autoComplete="email" />
                </label>
              </div>
            </fieldset>

            <fieldset>
              <legend>Produits et approvisionnement</legend>
              <div className="form-grid">
                <label>
                  Type d'activité *
                  <select name="activity" required defaultValue="">
                    <option value="" disabled>Choisir</option>
                    <option value="commerce">Commerce / magasin</option>
                    <option value="artisan">Artisan</option>
                    <option value="grossiste">Grossiste / fournisseur</option>
                    <option value="producteur">Producteur</option>
                  </select>
                </label>
                <label>
                  Types de produits *
                  <input name="product_types" type="text" required maxLength={240} placeholder="Ex. fournitures scolaires" />
                </label>
              </div>
              <label>
                Origine des produits *
                <textarea name="origin_description" required maxLength={1000} rows={4} placeholder="Indiquez les articles fabriqués, transformés ou importés, ainsi que les preuves disponibles." />
              </label>
              <label>
                Capacité de stock *
                <textarea name="stock_capacity" required maxLength={500} rows={3} placeholder="Quantités disponibles, fréquence d'approvisionnement et emplacement du stock." />
              </label>
              <label>
                Informations complémentaires
                <textarea name="notes" maxLength={1500} rows={4} placeholder="Délais de préparation, conditions de vente ou questions pour OPTA." />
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
