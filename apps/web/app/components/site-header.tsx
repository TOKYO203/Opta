import type { MouseEvent } from "react";
import { useEffect, useState } from "react";
import { Link, NavLink } from "react-router";
import { CART_UPDATED_EVENT, cartCount, getCart } from "../lib/cart";

type SiteHeaderProps = {
  cta?: { to: string; label: string };
};

type SessionHint = "user" | "seller" | "courier" | "admin" | null;

function closeMobileMenu(event: MouseEvent<HTMLAnchorElement>) {
  event.currentTarget.closest("details")?.removeAttribute("open");
}

export function SiteHeader({
  cta = { to: "/catalogue", label: "Voir le catalogue" },
}: SiteHeaderProps) {
  const [count, setCount] = useState(0);
  const [sessionHint, setSessionHint] = useState<SessionHint>(null);

  useEffect(() => {
    const update = () => setCount(cartCount(getCart()));
    update();
    window.addEventListener("storage", update);
    window.addEventListener(CART_UPDATED_EVENT, update);
    return () => {
      window.removeEventListener("storage", update);
      window.removeEventListener(CART_UPDATED_EVENT, update);
    };
  }, []);

  useEffect(() => {
    const cookies = document.cookie.split(";").map((c) => c.trim());
    const rawHint = cookies
      .find((c) => c.startsWith("opta_session_hint="))
      ?.slice("opta_session_hint=".length);
    setSessionHint(
      rawHint === "user" || rawHint === "seller" || rawHint === "courier" || rawHint === "admin"
        ? rawHint
        : null,
    );
  }, []);

  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link className="brand" to="/" aria-label="OPTA, accueil">
          OPT<span>A</span>
        </Link>

        <nav className="main-nav" aria-label="Navigation principale">
          <NavLink to="/catalogue">Collections</NavLink>
          <a href="/#demarche">Notre démarche</a>
          <NavLink className="nav-seller" to="/vendeurs">Vendeurs</NavLink>
          {sessionHint ? (
            <>
              <NavLink to="/compte">Mon compte</NavLink>
              <NavLink to="/wishlist">Wishlist</NavLink>
              <NavLink to="/historique-commandes">Commandes</NavLink>
              {sessionHint === "seller" ? (
                <NavLink to="/vendeur/tableau-de-bord">Espace vendeur</NavLink>
              ) : null}
              {sessionHint === "courier" ? (
                <NavLink to="/livreur/tableau-de-bord">Espace livreur</NavLink>
              ) : null}
              {sessionHint === "admin" ? (
                <NavLink to="/admin">Administration</NavLink>
              ) : null}
            </>
          ) : (
            <NavLink to="/connexion">Connexion</NavLink>
          )}
          <Link className="nav-cta" to={cta.to}>
            {cta.label} <span aria-hidden="true">↗</span>
          </Link>
          <Link className="nav-cart" to="/panier" aria-label={`Panier, ${count} article${count !== 1 ? "s" : ""}`}>
            Panier{count > 0 ? ` (${count})` : ""}
          </Link>
        </nav>

        <details className="mobile-menu">
          <summary aria-label="Menu de navigation">
            <span aria-hidden="true" />
            <span aria-hidden="true" />
            <span aria-hidden="true" />
          </summary>
          <nav className="mobile-nav" aria-label="Navigation mobile">
            <Link to="/" onClick={closeMobileMenu}>Accueil</Link>
            <Link to="/catalogue" onClick={closeMobileMenu}>Collections</Link>
            <a href="/#demarche" onClick={closeMobileMenu}>Notre démarche</a>
            <Link to="/vendeurs" onClick={closeMobileMenu}>Vendeurs</Link>
            <Link to="/panier" onClick={closeMobileMenu}>
              Panier{count > 0 ? ` (${count})` : ""}
            </Link>
            {sessionHint ? (
              <>
                <Link to="/compte" onClick={closeMobileMenu}>Mon compte</Link>
                <Link to="/wishlist" onClick={closeMobileMenu}>Wishlist</Link>
                <Link to="/historique-commandes" onClick={closeMobileMenu}>Commandes</Link>
                {sessionHint === "seller" ? (
                  <Link to="/vendeur/tableau-de-bord" onClick={closeMobileMenu}>Espace vendeur</Link>
                ) : null}
                {sessionHint === "courier" ? (
                  <Link to="/livreur/tableau-de-bord" onClick={closeMobileMenu}>Espace livreur</Link>
                ) : null}
                {sessionHint === "admin" ? (
                  <Link to="/admin" onClick={closeMobileMenu}>Administration</Link>
                ) : null}
              </>
            ) : (
              <Link to="/connexion" onClick={closeMobileMenu}>Connexion</Link>
            )}
            <Link
              className="button button-primary"
              to={cta.to}
              onClick={closeMobileMenu}
            >
              {cta.label} <span aria-hidden="true">↗</span>
            </Link>
          </nav>
        </details>
      </div>
    </header>
  );
}
