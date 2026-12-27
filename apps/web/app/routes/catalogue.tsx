import type { Route } from "./+types/catalogue";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Catalogue — OPTA Madagascar" },
    {
      name: "description",
      content: "Découvrez les premières collections en préparation chez OPTA.",
    },
    { property: "og:type", content: "website" },
    { property: "og:site_name", content: "OPTA Madagascar" },
    { property: "og:title", content: "Catalogue — OPTA Madagascar" },
    {
      property: "og:description",
      content: "Les premières collections OPTA sont en cours de sélection.",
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
    detail: "Collection en préparation",
  },
  {
    number: "02",
    title: "Études de santé",
    description:
      "Des essentiels pour les étudiants en médecine et les filières paramédicales.",
    detail: "Collection en préparation",
  },
  {
    number: "03",
    title: "Vie quotidienne",
    description:
      "Une sélection d'articles pratiques choisis pour leur utilité.",
    detail: "Collection en préparation",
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
          <a className="nav-cta" href="/">Accueil</a>
        </nav>
      </header>

      <main className="container catalogue-page">
        <p className="eyebrow"><span className="status-dot" /> Catalogue en préparation</p>
        <h1>Des choix utiles.<br /><em>Pas de fausses promesses.</em></h1>
        <p className="lead">
          Les premières collections OPTA sont en cours de sélection. Les fiches
          produits apparaîtront ici après validation des articles, de leur origine,
          des prix et des disponibilités.
        </p>

        <section className="catalogue-grid" aria-label="Collections à venir">
          {collections.map((item) => (
            <article className="catalogue-card" key={item.number}>
              <span className="catalogue-number">{item.number}</span>
              <div>
                <p className="catalogue-status">{item.detail}</p>
                <h2>{item.title}</h2>
                <p>{item.description}</p>
              </div>
            </article>
          ))}
        </section>

        <section className="catalogue-promise" id="transparence">
          <h2>Ce qui sera indiqué sur chaque produit</h2>
          <ul>
            <li>Prix affiché en ariary (MGA)</li>
            <li>Disponibilité réelle et quantité proposée</li>
            <li>Origine clairement renseignée ou signalée comme à confirmer</li>
            <li>Description et contenu précis des kits</li>
          </ul>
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
