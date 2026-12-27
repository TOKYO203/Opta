import type { Route } from "./+types/sellers";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Vendeurs partenaires — OPTA Madagascar" },
    {
      name: "description",
      content:
        "OPTA prépare l'accueil de vendeurs partenaires à Madagascar. Découvrez la démarche et les informations à préparer avant l'ouverture des candidatures.",
    },
    { property: "og:type", content: "website" },
    { property: "og:site_name", content: "OPTA Madagascar" },
    { property: "og:title", content: "Vendeurs partenaires — OPTA Madagascar" },
    {
      property: "og:description",
      content:
        "Une collaboration claire et progressive, préparée avec les vendeurs malgaches.",
    },
    { name: "twitter:card", content: "summary" },
  ];
}

const principles = [
  {
    number: "01",
    title: "Des informations fiables",
    description:
      "Des fiches qui présentent les caractéristiques, l'origine et la disponibilité sans ambiguïté.",
  },
  {
    number: "02",
    title: "Des conditions expliquées",
    description:
      "Les règles de vente, de paiement, de livraison et de retour seront communiquées avant toute adhésion.",
  },
  {
    number: "03",
    title: "Une ouverture progressive",
    description:
      "L'accueil des partenaires se fera par étapes, au rythme des capacités de préparation et de livraison.",
  },
];

const checklist = [
  "Une présentation de votre activité et des coordonnées professionnelles",
  "Une liste des produits, avec leurs caractéristiques et leurs prix",
  "Des informations vérifiables sur l'origine et la disponibilité",
  "Des photos dont vous détenez les droits d'utilisation",
  "Vos possibilités de préparation et de remise ou livraison",
];

export default function Sellers() {
  return (
    <>
      <header className="site-header container">
        <a className="brand" href="/" aria-label="OPTA, accueil">
          OPT<span>A</span>
        </a>
        <nav className="main-nav" aria-label="Navigation principale">
          <a href="/#collections">Collections</a>
          <a href="/#demarche">Notre démarche</a>
          <a className="nav-seller" href="/vendeurs" aria-current="page">Vendeurs</a>
          <a className="nav-cta" href="/catalogue">Voir le catalogue <span aria-hidden="true">↗</span></a>
        </nav>
      </header>

      <main className="container sellers-page" id="main-content" tabIndex={-1}>
        <section className="seller-hero">
          <div className="seller-hero-copy">
            <p className="eyebrow"><span className="status-dot" /> Partenariats en préparation</p>
            <h1>Construisons une vitrine <em>qui inspire confiance.</em></h1>
            <p className="lead">
              Vous êtes commerçant ou fournisseur à Madagascar ? OPTA prépare
              l'accueil de ses premiers vendeurs partenaires, avec des
              informations claires et des conditions connues à l'avance.
            </p>
            <a className="button button-primary" href="/vendeurs/candidature">
              Préparer une candidature <span aria-hidden="true">↗</span>
            </a>
          </div>
          <aside className="seller-status-card" aria-label="État du programme vendeur">
            <span className="seller-status-label">État du programme</span>
            <strong>Pré-candidatures</strong>
            <p>
              Le pilote recueille des expressions d'intérêt à Antananarivo.
              Chaque dossier est examiné avant une éventuelle proposition de partenariat.
            </p>
            <span className="seller-status-rule" />
            <span className="seller-status-foot">Aucun accord ou calendrier de vente n'est garanti.</span>
          </aside>
        </section>

        <section className="seller-principles" aria-labelledby="seller-principles-title">
          <div className="seller-section-heading">
            <p className="section-kicker">Une collaboration saine</p>
            <h2 id="seller-principles-title">Les bases avant la mise en ligne.</h2>
            <p>
              La confiance se construit avec des règles compréhensibles, pas
              avec des promesses de visibilité ou de ventes garanties.
            </p>
          </div>
          <div className="seller-principle-grid">
            {principles.map((item) => (
              <article className="seller-principle-card" key={item.number}>
                <span>{item.number}</span>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="seller-terms" aria-labelledby="seller-terms-title">
          <div>
            <p className="section-kicker">Pas de petites lignes</p>
            <h2 id="seller-terms-title">Les conditions seront connues avant tout partenariat.</h2>
          </div>
          <p>
            Les commissions, moyens et délais de paiement, responsabilités,
            modalités de livraison, retours et remboursements restent à définir.
            OPTA les publiera et les expliquera avant d'accepter des candidatures
            ou d'accepter un partenaire. Vous pouvez déposer une pré-candidature,
            sans engagement commercial pour vous ni pour OPTA.
          </p>
        </section>

        <section className="seller-checklist" id="preparer" aria-labelledby="seller-checklist-title">
          <div className="seller-section-heading">
            <p className="section-kicker">Pour prendre de l'avance</p>
            <h2 id="seller-checklist-title">Les éléments utiles à préparer.</h2>
            <p>
              Cette liste est indicative. Elle ne constitue pas une demande de
              pièces et aucun document ne doit être envoyé pour le moment.
            </p>
          </div>
          <ul className="seller-checklist-list">
            {checklist.map((item, index) => (
              <li key={item}>
                <span aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                {item}
              </li>
            ))}
          </ul>
        </section>

        <section className="courier-invitation" aria-labelledby="courier-invitation-title">
          <div>
            <p className="section-kicker">Vous livrez à Antananarivo ?</p>
            <h2 id="courier-invitation-title">Candidature livreur</h2>
          </div>
          <p>
            OPTA recrute ou active progressivement des livreurs pour le pilote.
            Les missions ne sont attribuées qu'après acceptation du dossier.
          </p>
          <a className="button button-light" href="/livreurs/candidature">
            Proposer sa candidature <span aria-hidden="true">↗</span>
          </a>
        </section>

        <section className="seller-faq" aria-labelledby="seller-faq-title">
          <p className="section-kicker">Questions fréquentes</p>
          <h2 id="seller-faq-title">Avant de rejoindre OPTA</h2>
          <details>
            <summary>Puis-je manifester mon intérêt maintenant ?</summary>
            <p>
              Oui, vous pouvez envoyer une pré-candidature pour le pilote.
              L'ouverture des ventes et l'acceptation d'un vendeur interviendront
              seulement après validation des conditions de partenariat.
            </p>
          </details>
          <details>
            <summary>Quels produits pourront être proposés ?</summary>
            <p>
              Les catégories seront définies progressivement. Les critères de
              sélection et éventuelles exigences propres à certains produits
              seront publiés avant l'ouverture des candidatures.
            </p>
          </details>
          <details>
            <summary>Quels frais ou commissions sont prévus ?</summary>
            <p>
              Aucun tarif partenaire n'est annoncé à ce stade. Les coûts et
              conditions applicables seront communiqués clairement avant toute adhésion.
            </p>
          </details>
          <details>
            <summary>OPTA peut-il garantir des ventes ou une livraison ?</summary>
            <p>
              Non. Le programme n'est pas encore ouvert et aucun volume de vente,
              délai ou service logistique n'est garanti.
            </p>
          </details>
        </section>

        <div className="seller-back-link">
          <a className="text-link" href="/">Retour à OPTA <span aria-hidden="true">↗</span></a>
        </div>
      </main>

      <footer className="site-footer container">
        <strong>OPTA</strong>
        <span>Madagascar · Une sélection utile, sans superflu.</span>
        <span>© 2026 OPTA</span>
      </footer>
    </>
  );
}
