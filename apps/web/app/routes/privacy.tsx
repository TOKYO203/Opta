import { useLoaderData } from "react-router";
import { cloudflareContext } from "../lib/cloudflare-context";
import type { Route } from "./+types/privacy";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Confidentialité des pré-candidatures — OPTA" },
    {
      name: "description",
      content:
        "Informations sur l'utilisation, la conservation et la protection des pré-candidatures OPTA.",
    },
  ];
}

export async function loader({ context }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  const runtimeEnv = env as Env & { OPTA_PRIVACY_CONTACT?: string };
  return { privacyContact: runtimeEnv.OPTA_PRIVACY_CONTACT ?? "" };
}

export default function Privacy() {
  const { privacyContact } = useLoaderData<typeof loader>();

  return (
    <>
      <header className="site-header container">
        <a className="brand" href="/" aria-label="OPTA, accueil">
          OPT<span>A</span>
        </a>
        <nav className="main-nav" aria-label="Navigation principale">
          <a href="/vendeurs">Espace vendeurs</a>
          <a className="nav-cta" href="/">Accueil</a>
        </nav>
      </header>

      <main className="container application-page privacy-page" id="main-content" tabIndex={-1}>
        <a className="text-link application-back" href="/vendeurs">← Retour à l'espace vendeurs</a>
        <p className="eyebrow"><span className="status-dot" /> Données des pré-candidatures</p>
        <h1>Confidentialité.</h1>
        <p className="lead">
          OPTA utilise les informations du formulaire uniquement pour examiner
          une pré-candidature, demander des précisions et répondre au candidat.
        </p>

        <section className="privacy-content">
          <h2>Informations recueillies</h2>
          <p>
            Selon le formulaire : nom, activité, téléphone, e-mail facultatif,
            types et origine des produits, capacité de stock, zones et
            disponibilités de livraison, ainsi que les informations
            complémentaires volontairement fournies.
          </p>

          <h2>Utilisation et accès</h2>
          <p>
            Ces informations servent à évaluer une éventuelle collaboration et
            à contacter le candidat. Elles ne sont pas publiées, vendues ni
            partagées avec d'autres vendeurs. L'accès est réservé aux personnes
            OPTA chargées d'examiner les dossiers.
          </p>

          <h2>Durée de conservation</h2>
          <p>
            Si aucun partenariat n'est conclu, OPTA prévoit de supprimer le
            dossier au plus tard 12 mois après la clôture de son examen. Si un
            partenariat est conclu, les informations nécessaires à la relation
            seront conservées selon les obligations applicables et les règles
            contractuelles communiquées au partenaire.
          </p>

          <h2>Vos demandes</h2>
          <p>
            Vous pouvez demander l'accès, la correction ou la suppression des
            informations liées à votre dossier. Contactez OPTA en indiquant sa
            référence, sans transmettre de justificatifs sensibles par e-mail.
          </p>
          {privacyContact ? (
            <p>
              Contact confidentialité :{" "}
              <a href={`mailto:${privacyContact}`}>{privacyContact}</a>
            </p>
          ) : (
            <p className="application-error">
              Le contact confidentialité n'est pas configuré. Le recueil des
              pré-candidatures reste désactivé jusqu'à sa configuration.
            </p>
          )}
          <p className="application-note">
            Cette notice décrit le traitement prévu pour le pilote ; elle doit
            être revue au regard des obligations locales avant l'ouverture
            effective des candidatures.
          </p>
        </section>
      </main>

      <footer className="site-footer container">
        <strong>OPTA</strong>
        <span>Madagascar · Une sélection utile, sans superflu.</span>
        <span>© 2026 OPTA</span>
      </footer>
    </>
  );
}
