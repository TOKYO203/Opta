import type { MouseEvent } from "react";
import { useEffect, useState } from "react";
import { Form, Link, useRouteLoaderData } from "react-router";
import { CART_UPDATED_EVENT, cartCount, getCart } from "../lib/cart";
import type { HeaderCategory } from "../lib/supabase";

type SessionHint = "user" | "seller" | "courier" | "admin" | null;
type RootHeaderData = { headerCategories?: HeaderCategory[] };

function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <circle cx="11" cy="11" r="7" />
      <path d="m16.5 16.5 4.5 4.5" />
    </svg>
  );
}

function UserIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="8" r="4" />
      <path d="M4.5 20c0-4 3.4-7 7.5-7s7.5 3 7.5 7" />
    </svg>
  );
}

function PackageIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="m21 8-9-5-9 5v8l9 5 9-5V8Z" />
      <path d="m3 8 9 5 9-5M12 13v8" />
    </svg>
  );
}

function CartIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 4h2l2.4 10.2a2 2 0 0 0 2 1.8h7.8a2 2 0 0 0 2-1.6L21 8H6" />
      <circle cx="10" cy="20" r="1" />
      <circle cx="17" cy="20" r="1" />
    </svg>
  );
}

function MenuIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <path d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  );
}

function closeMobileMenu(event: MouseEvent<HTMLAnchorElement>) {
  event.currentTarget.closest("details")?.removeAttribute("open");
}

export function SiteHeader() {
  const rootData = useRouteLoaderData("root") as RootHeaderData | undefined;
  const categories = rootData?.headerCategories ?? [];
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
    const cookies = document.cookie.split(";").map((cookie) => cookie.trim());
    const rawHint = cookies
      .find((cookie) => cookie.startsWith("opta_session_hint="))
      ?.slice("opta_session_hint=".length);
    setSessionHint(
      rawHint === "user" || rawHint === "seller" || rawHint === "courier" || rawHint === "admin"
        ? rawHint
        : null,
    );
  }, []);

  const cartLabel = `Panier, ${count} article${count !== 1 ? "s" : ""}`;

  return (
    <header className="mkt-header">
      <div className="mkt-topbar">
        <div className="container mkt-topbar-inner">
          <span className="mkt-location">Antananarivo · Madagascar</span>
          <div className="mkt-topbar-links">
            <Link to="/vendeurs">Vendre sur OPTA</Link>
            <Link to="/confidentialite">Confidentialité</Link>
            {sessionHint === "admin" ? <Link to="/admin">Administration</Link> : null}
          </div>
        </div>
      </div>

      <div className="container mkt-header-main">
        <Link className="mkt-logo" to="/" aria-label="OPTA, accueil">
          OPT<span>A</span>
        </Link>

        <Form className="mkt-search" method="get" action="/catalogue" role="search">
          <label className="sr-only" htmlFor="mkt-header-search">Rechercher un produit</label>
          <input
            id="mkt-header-search"
            name="q"
            type="search"
            placeholder="Rechercher un produit, une catégorie…"
            maxLength={100}
          />
          <button type="submit" aria-label="Rechercher">
            <SearchIcon />
          </button>
        </Form>

        <div className="mkt-actions">
          <Link className="mkt-action" to={sessionHint ? "/compte" : "/connexion"}>
            <UserIcon />
            <span>{sessionHint ? "Mon compte" : "Connexion"}</span>
          </Link>
          <Link className="mkt-action" to="/historique-commandes">
            <PackageIcon />
            <span>Commandes</span>
          </Link>
          <Link className="mkt-action mkt-cart-action" to="/panier" aria-label={cartLabel}>
            <CartIcon />
            <span>Panier</span>
            {count > 0 ? <strong className="mkt-cart-count">{count}</strong> : null}
          </Link>
        </div>

        <div className="mkt-mobile-actions">
          <Link className="mkt-mobile-cart" to="/panier" aria-label={cartLabel}>
            <CartIcon />
            {count > 0 ? <strong className="mkt-cart-count">{count}</strong> : null}
          </Link>
          <details className="mkt-mobile-menu">
            <summary aria-label="Menu de navigation">
              <MenuIcon />
            </summary>
            <nav className="mkt-mobile-nav" aria-label="Navigation mobile">
              <p className="mkt-mobile-heading">Catégories</p>
              <Link to="/catalogue" onClick={closeMobileMenu}>Toutes les catégories</Link>
              {categories.map((category) => (
                <Link
                  key={category.id}
                  to={`/catalogue?categorie=${encodeURIComponent(category.slug)}`}
                  onClick={closeMobileMenu}
                >
                  {category.name}
                </Link>
              ))}
              <p className="mkt-mobile-heading">Mon espace</p>
              <Link to={sessionHint ? "/compte" : "/connexion"} onClick={closeMobileMenu}>
                {sessionHint ? "Mon compte" : "Connexion"}
              </Link>
              <Link to="/historique-commandes" onClick={closeMobileMenu}>Commandes</Link>
              <Link to="/panier" onClick={closeMobileMenu}>
                Panier{count > 0 ? ` (${count})` : ""}
              </Link>
              <Link to="/wishlist" onClick={closeMobileMenu}>Wishlist</Link>
              {sessionHint === "seller" ? (
                <Link to="/vendeur/tableau-de-bord" onClick={closeMobileMenu}>Espace vendeur</Link>
              ) : null}
              {sessionHint === "courier" ? (
                <Link to="/livreur/tableau-de-bord" onClick={closeMobileMenu}>Espace livreur</Link>
              ) : null}
              {sessionHint === "admin" ? (
                <Link to="/admin" onClick={closeMobileMenu}>Administration</Link>
              ) : null}
              <Link to="/vendeurs" onClick={closeMobileMenu}>Vendre sur OPTA</Link>
            </nav>
          </details>
        </div>
      </div>

      <nav className="mkt-category-nav" aria-label="Catégories">
        <div className="container mkt-category-nav-inner">
          <Link className="mkt-all-categories" to="/catalogue">Toutes les catégories</Link>
          {categories.map((category) => (
            <Link key={category.id} to={`/catalogue?categorie=${encodeURIComponent(category.slug)}`}>
              {category.name}
            </Link>
          ))}
          {sessionHint === "seller" ? <Link to="/vendeur/tableau-de-bord">Espace vendeur</Link> : null}
          {sessionHint === "courier" ? <Link to="/livreur/tableau-de-bord">Espace livreur</Link> : null}
        </div>
      </nav>
    </header>
  );
}
