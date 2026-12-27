import type { Route } from "./+types/home";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "OPTA — Le quotidien, mieux préparé." },
    {
      name: "description",
      content:
        "OPTA sélectionne des essentiels utiles et compose des kits pratiques pour Madagascar.",
    },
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
        <span className="header-label">Bientôt à Madagascar</span>
      </header>

      <main className="container">
        <section className="hero">
          <div className="hero-copy">
            <p className="eyebrow"><span className="status-dot" /> Le lancement se prépare</p>
            <h1>Le quotidien,<br /><em>mieux préparé.</em></h1>
            <p className="lead">
              OPTA sélectionne des essentiels utiles et compose des kits pratiques
              pour simplifier les achats du quotidien, des fournitures scolaires
              aux équipements pour étudiants.
            </p>
          </div>

          <aside className="hero-panel" aria-label="Premières collections">
            <p className="panel-label">Les premières collections</p>
            <div className="collection-stack">
              <div className="collection-row">
                <span><strong>Rentrée scolaire</strong><small>Des essentiels réunis</small></span>
                <b>01</b>
              </div>
              <div className="collection-row">
                <span><strong>Études de santé</strong><small>Médecine & paramédical</small></span>
                <b>02</b>
              </div>
              <div className="collection-row">
                <span><strong>Articles utiles</strong><small>Sélection OPTA</small></span>
                <b>03</b>
              </div>
            </div>
          </aside>
        </section>

        <section className="collections-section">
          <div className="section-heading">
            <h2>Une offre pensée pour être utile.</h2>
            <p>Les premières gammes en préparation</p>
          </div>
          <div className="collection-grid">
            {collections.map((item) => (
              <article className="collection-card" key={item.number}>
                <div className="collection-icon" aria-hidden="true">{item.icon}</div>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
              </article>
            ))}
          </div>
        </section>

        <p className="transparency-note">
          <strong>Transparence :</strong> OPTA démarre avec ses propres produits,
          sélectionnés auprès de fournisseurs et revendus individuellement ou en
          kits. Le catalogue, les prix, les stocks, les paiements et les livraisons
          seront annoncés lorsqu'ils seront effectivement disponibles.
        </p>
      </main>

      <footer className="site-footer container">
        <strong>OPTA</strong>
        <span>Madagascar · Une sélection utile, sans superflu.</span>
        <span>© 2026 OPTA</span>
      </footer>
    </>
  );
}
