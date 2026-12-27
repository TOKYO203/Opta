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

type ApplicationEnv = Env & { OPTA_PRIVACY_CONTACT?: string };

export async function loader({ context }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  const runtimeEnv = env as ApplicationEnv;
  return {
    privacyContact: runtimeEnv.OPTA_PRIVACY_CONTACT ?? "",
    intakeConfigured: false,
  };
}

type SubmissionResult =
  | { ok: true; reference: string }
  | { ok: false; error: string };

export async function action({ request }: Route.ActionArgs) {
  // Deliberate fail-closed behavior: public intake stays disabled until a
  // reviewed server-side submission service and database policies are ready.
  await request.formData();
  return {
    ok: false,
    error:
      "Le recueil de pré-candidatures est temporairement désactivé. Aucune donnée n'a été transmise.",
  } satisfies SubmissionResult;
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
