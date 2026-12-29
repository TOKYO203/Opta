import { Link, useRouteLoaderData } from "react-router";
import type { HeaderCategory } from "../lib/supabase";

type RootHeaderData = { headerCategories?: HeaderCategory[] };

export function SiteFooter() {
  const rootData = useRouteLoaderData("root") as RootHeaderData | undefined;
  const categories = rootData?.headerCategories ?? [];

  return (
    <footer className="mkt-footer">
      <div className="container mkt-footer-top">
        <div className="mkt-footer-brand">
          <Link className="mkt-logo" to="/" aria-label="OPTA, accueil">
            OPT<span>A</span>
          </Link>
          <p>La marketplace malgache : produits utiles, prix clairs et fiches détaillées.</p>
        </div>

        <nav className="mkt-footer-column" aria-label="Catégories">
          <h2 className="mkt-footer-heading">Catégories</h2>
          {categories.slice(0, 6).map((category) => (
            <Link
              key={category.id}
              to={`/catalogue?categorie=${encodeURIComponent(category.slug)}`}
            >
              {category.name}
            </Link>
          ))}
          <Link to="/catalogue">Toutes les catégories</Link>
        </nav>

        <nav className="mkt-footer-column" aria-label="Mon espace">
          <h2 className="mkt-footer-heading">Mon espace</h2>
          <Link to="/compte">Mon compte</Link>
          <Link to="/historique-commandes">Commandes</Link>
          <Link to="/panier">Panier</Link>
          <Link to="/wishlist">Wishlist</Link>
        </nav>

        <nav className="mkt-footer-column" aria-label="OPTA">
          <h2 className="mkt-footer-heading">OPTA</h2>
          <Link to="/vendeurs">Vendeurs partenaires</Link>
          <Link to="/vendeurs/candidature">Candidature vendeur</Link>
          <Link to="/livreurs/candidature">Candidature livreur</Link>
          <Link to="/confidentialite">Confidentialité</Link>
        </nav>
      </div>

      <div className="container mkt-footer-bottom">
        <span>© 2026 OPTA · Madagascar</span>
        <span>Paiement et livraison réels désactivés pendant la phase de développement.</span>
      </div>
    </footer>
  );
}
