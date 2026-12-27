import type { Route } from "./+types/home";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "OPTA — Le quotidien, mieux préparé." },
    {
      name: "description",
      content:
        "OPTA sélectionne des essentiels utiles et compose des kits pratiques pour Madagascar.",
    },
    { property: "og:type", content: "website" },
    { property: "og:site_name", content: "OPTA Madagascar" },
    { property: "og:title", content: "OPTA — Le quotidien, mieux préparé." },
    {
      property: "og:description",
      content: "Des essentiels utiles et des kits pratiques, sélectionnés pour Madagascar.",
    },
    { name: "twitter:card", content: "summary" },
  ];
}

const collections = [
  {
    number: "01",
    icon: "✎",
    title: "Kits scolaires",
    description:
      "Des fournitures regroupées selon les besoins et les niveaux, pour préparer la rentrée plus simplement.",
  },
  {
    number: "02",
    icon: "＋",
    title: "Étudiants en santé",
    description:
      "Des sélections adaptées aux étudiants en médecine et aux différentes filières paramédicales.",
  },
  {
    number: "03",
    icon: "◇",
    title: "Essentiels du quotidien",
    description:
      "Une sélection d'articles pratiques, avec des informations claires sur leur origine et leurs caractéristiques.",
  },
];

export default function Home() {
  return (
    <>
      <header className="site-header container">
        <a className="brand" href="/" aria-label="OPTA, accueil">
          OPT<span>A</span>
        </a>
        <nav className="main-nav" aria-label="Navigation principale">
          <a href="#collections">Collections</a>
          <a href="#demarche">Notre démarche</a>
          <a className="nav-seller" href="/vendeurs">Vendeurs</a>
          <a className="nav-cta" href="/catalogue">Voir le catalogue <span aria-hidden="true">↗</span></a>
        </nav>
      </header>

      <main className="container" id="main-content" tabIndex={-1}>
        <section className="hero">
          <div className="hero-copy">
            <p className="eyebrow"><span className="status-dot" /> Le lancement se prépare</p>
            <h1>Le quotidien,<br /><em>mieux préparé.</em></h1>
            <p className="lead">
              OPTA sélectionne des essentiels utiles et compose des kits pratiques
              pour simplifier les achats du quotidien, des fournitures scolaires
              aux équipements pour étudiants.
            </p>
            <div className="hero-actions">
              <a className="button button-primary" href="/catalogue">Découvrir les collections <span aria-hidden="true">↗</span></a>
              <a className="text-link" href="#demarche">Comprendre notre démarche</a>
            </div>
            <p className="hero-footnote">Une boutique indépendante · Madagascar</p>
          </div>

          <div className="hero-visual" role="img" aria-label="Univers visuel OPTA, une sélection d'essentiels pour les études et le quotidien">
            <div className="hero-visual-grain" />
            <div className="visual-orbit visual-orbit-one" />
            <div className="visual-orbit visual-orbit-two" />
            <div className="visual-brand">OPTA<span>.</span></div>
            <div className="visual-center">
              <span className="visual-overline">CHOISI AVEC ATTENTION</span>
              <strong>Le sens<br />de l'essentiel.</strong>
              <span className="visual-index">MADAGASCAR · 2026</span>
            </div>
            <div className="visual-chip visual-chip-top">ÉTUDES <b>01</b></div>
            <div className="visual-chip visual-chip-bottom">QUOTIDIEN <b>02</b></div>
            <div className="visual-stamp">O.</div>
            <p className="visual-caption">Une sélection utile,<br />sans superflu.</p>
          </div>
        </section>

        <section className="collections-section" id="collections">
          <div className="section-heading">
            <div>
              <p className="section-kicker">Nos univers</p>
              <h2>Une offre pensée pour être utile.</h2>
            </div>
            <a className="text-link" href="/catalogue">Voir les collections <span aria-hidden="true">→</span></a>
          </div>
          <div className="collection-grid">
            {collections.map((item) => (
              <article className="collection-card" key={item.number}>
                <div className="card-topline">
                  <div className="collection-icon" aria-hidden="true">{item.icon}</div>
                  <span>{item.number}</span>
                </div>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
                <a href="/catalogue" className="card-link">Explorer bientôt <span aria-hidden="true">↗</span></a>
              </article>
            ))}
          </div>
        </section>

        <section className="approach-section" id="demarche">
          <div>
            <p className="section-kicker">Notre engagement</p>
            <h2>Clair sur les produits.<br /><em>Clair sur les conditions.</em></h2>
          </div>
          <div className="approach-copy">
            <p>
              OPTA démarre avec ses propres produits, sélectionnés auprès de
              fournisseurs puis revendus à l'unité ou en kits. Chaque fiche devra
              présenter des informations vérifiées avant sa mise en vente.
            </p>
            <ul className="promise-list">
              <li><span>01</span> Origine du produit clairement indiquée</li>
              <li><span>02</span> Prix en ariary et disponibilité réelle</li>
              <li><span>03</span> Composition exacte des kits</li>
            </ul>
            <a className="button button-light" href="/catalogue">Voir les collections en préparation</a>
          </div>
        </section>

        <p className="transparency-note">
          <strong>Transparence :</strong> le catalogue, les prix, les stocks, les
          paiements et les modalités de livraison seront annoncés lorsqu'ils
          seront effectivement disponibles. Aucune commande n'est ouverte à ce stade.
        </p>

        <section className="seller-invitation" aria-labelledby="seller-invitation-title">
          <div>
            <p className="section-kicker">Vous êtes vendeur à Madagascar ?</p>
            <h2 id="seller-invitation-title">Préparons ensemble la suite.</h2>
          </div>
          <div className="seller-invitation-copy">
            <p>
              OPTA prépare l'accueil de vendeurs partenaires. Découvrez notre
              démarche et les informations qui seront utiles avant l'ouverture
              des candidatures.
            </p>
            <a className="text-link" href="/vendeurs">
              Découvrir l'espace vendeurs <span aria-hidden="true">↗</span>
            </a>
          </div>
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
