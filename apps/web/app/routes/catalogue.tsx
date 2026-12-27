import type { Route } from "./+types/catalogue";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Catalogue — OPTA Madagascar" },
    {
      name: "description",
      content: "Consultez les collections en préparation et les informations qui accompagneront chaque produit OPTA.",
    },
    { property: "og:type", content: "website" },
    { property: "og:site_name", content: "OPTA Madagascar" },
    { property: "og:title", content: "Catalogue — OPTA Madagascar" },
    {
      property: "og:description",
      content: "Les collections OPTA sont en cours de sélection. Aucun produit n'est encore proposé à la commande.",
    },
    { name: "twitter:card", content: "summary" },
  ];
}

const collections = [
  {
    number: "01",
    title: "Rentrée scolaire",
    description:
      "Des fournitures utiles, pensées pour faciliter la préparation de la rentrée.",
    detail: "Sélection en préparation",
  },
  {
    number: "02",
    title: "Études de santé",
    description:
      "Des essentiels pour les étudiants en médecine et les filières paramédicales.",
    detail: "Sélection en préparation",
  },
  {
    number: "03",
    title: "Vie quotidienne",
    description:
      "Une sélection d'articles pratiques choisis pour leur utilité.",
    detail: "Sélection en préparation",
  },
];

export default function Catalogue() {
  return (
    <>
      <header className="site-header container">
        <a className="brand" href="/" aria-label="OPTA, accueil">
          OPT<span>A</span>
        </a>
        <nav className="main-nav" aria-label="Navigation principale">
          <a href="/#collections">Collections</a>
          <a href="/#demarche">Notre démarche</a>
          <a className="nav-seller" href="/vendeurs">Vendeurs</a>
          <a className="nav-cta" href="/">Accueil</a>
        </nav>
      </header>

      <main className="container catalogue-page" id="main-content" tabIndex={-1}>
        <p className="eyebrow"><span className="status-dot" /> Catalogue en préparation</p>
        <h1>Des choix utiles.<br /><em>Pas de fausses promesses.</em></h1>
        <p className="lead">
          Les premières collections OPTA sont en cours de sélection. Les fiches
          produits seront publiées après vérification des articles, de leur origine,
          de leur prix et de leur disponibilité.
        </p>

        <section className="catalogue-status-panel" aria-label="État du catalogue">
          <div>
            <span className="catalogue-status-label">État actuel</span>
            <strong>Aucun produit publié</strong>
            <p>Le catalogue est en cours de constitution.</p>
          </div>
          <div className="catalogue-order-state">
            <span className="status-dot" />
            <span>Les commandes ne sont pas encore ouvertes.</span>
          </div>
        </section>

        <section className="catalogue-section" aria-labelledby="collections-title">
          <div className="catalogue-section-heading">
            <p className="section-kicker">Les premières sélections</p>
            <h2 id="collections-title">Trois univers à explorer bientôt</h2>
          </div>
          <div className="catalogue-grid">
            {collections.map((item) => (
              <article className="catalogue-card" key={item.number}>
                <span className="catalogue-number">{item.number}</span>
                <div>
                  <p className="catalogue-status">{item.detail}</p>
                  <h3>{item.title}</h3>
                  <p>{item.description}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="catalogue-promise" id="transparence">
          <p className="section-kicker">Informations produit</p>
          <h2>La transparence avant la mise en vente</h2>
          <ul>
            <li>Prix clairement affiché en ariary (MGA)</li>
            <li>Disponibilité et quantité réellement proposées</li>
            <li>Origine renseignée, ou explicitement indiquée comme à confirmer</li>
            <li>Composition détaillée pour chaque kit</li>
          </ul>
        </section>

        <section className="catalogue-faq" aria-labelledby="catalogue-faq-title">
          <p className="section-kicker">Questions fréquentes</p>
          <h2 id="catalogue-faq-title">Avant l'ouverture du catalogue</h2>
          <details>
            <summary>Pourquoi aucun produit n'est-il affiché ?</summary>
            <p>Les références, les prix et les quantités doivent être validés avant publication. Nous préférons un catalogue incomplet mais exact à des annonces non vérifiées.</p>
          </details>
          <details>
            <summary>Comment l'origine des produits sera-t-elle indiquée ?</summary>
            <p>Chaque fiche précisera l'origine connue : fabriqué à Madagascar, transformé à Madagascar, importé ou origine à confirmer. Elle ne sera pas déduite du lieu de vente.</p>
          </details>
          <details>
            <summary>Puis-je déjà passer une commande ?</summary>
            <p>Non. Les commandes ne sont pas ouvertes à ce stade. Cette page sera actualisée lorsque des produits et leurs conditions de vente auront été validés.</p>
          </details>
        </section>

        <a className="button button-primary" href="/">Retour à l'accueil</a>
      </main>

      <footer className="site-footer container">
        <strong>OPTA</strong>
        <span>Madagascar · Une sélection utile, sans superflu.</span>
        <span>© 2026 OPTA</span>
      </footer>
    </>
  );
}
