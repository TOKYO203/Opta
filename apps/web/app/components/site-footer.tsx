import { Link } from "react-router";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <div className="footer-brand">
          <Link className="brand" to="/" aria-label="OPTA, accueil">
            OPT<span>A</span>
          </Link>
          <p>Une sélection utile, sans superflu. Madagascar.</p>
        </div>

        <nav className="footer-nav" aria-label="Liens de pied de page">
          <div>
            <span className="footer-heading">Découvrir</span>
            <Link to="/catalogue">Catalogue</Link>
            <a href="/#demarche">Notre démarche</a>
            <Link to="/vendeurs">Vendeurs partenaires</Link>
          </div>
          <div>
            <span className="footer-heading">Participer</span>
            <Link to="/vendeurs/candidature">Candidature vendeur</Link>
            <Link to="/livreurs/candidature">Candidature livreur</Link>
            <Link to="/confidentialite">Confidentialité</Link>
          </div>
        </nav>

        <div className="footer-legal">
          <span>© 2026 OPTA</span>
          <span>Madagascar · Une sélection utile, sans superflu.</span>
        </div>
      </div>
    </footer>
  );
}
