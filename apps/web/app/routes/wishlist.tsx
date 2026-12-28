import { useState, useEffect } from "react";
import { Link, useLoaderData } from "react-router";
import { cloudflareContext } from "../lib/cloudflare-context";
import { getSupabaseConfig } from "../lib/supabase";
import { getWishlist, removeFromWishlist } from "../lib/wishlist";
import type { WishlistItem } from "../lib/wishlist";
import { SiteHeader } from "../components/site-header";
import { SiteFooter } from "../components/site-footer";
import type { Route } from "./+types/wishlist";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Ma wishlist — OPTA Madagascar" },
    { name: "description", content: "Vos produits sauvegardés OPTA." },
    { property: "og:type", content: "website" },
    { property: "og:site_name", content: "OPTA Madagascar" },
    { property: "og:title", content: "Ma wishlist — OPTA Madagascar" },
    { name: "twitter:card", content: "summary" },
  ];
}

export async function loader({ context }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  const config = getSupabaseConfig(env);
  return { configured: !!config };

}

export default function WishlistPage() {
  const { configured } = useLoaderData<typeof loader>();
  const [items, setItems] = useState<WishlistItem[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const wishlist = getWishlist();
    setItems(wishlist);
    setLoaded(true);
  }, []);

  function handleRemove(productId: string) {
    removeFromWishlist(productId);
    setItems(getWishlist());
  }

  if (!loaded) {
    return (
      <section className="wishlist-page" aria-label="Wishlist">
        <p>Chargement...</p>
      </section>
    );
  }

  if (items.length === 0) {
    return (
      <section className="wishlist-empty" aria-label="Wishlist vide">
        <p className="eyebrow"><span className="status-dot" /> Wishlist vide</p>
        <h1>Votre wishlist est vide</h1>
        <p>Aucun produit n'a été sauvegardé. Parcourir le catalogue pour ajouter des articles.</p>
        <Link className="button button-primary" to="/catalogue">
          Parcourir le catalogue
        </Link>
      </section>
    );
  }

  return (
    <section className="wishlist-page" aria-label="Wishlist">
      <header className="wishlist-header">
        <h1>Ma wishlist</h1>
        <p>{items.length} produit{items.length > 1 ? "s" : ""} sauvegardé{items.length > 1 ? "s" : ""}</p>
      </header>

      <div className="product-card-grid">
        {items.map((item) => (
          <article className="product-card" key={item.productId}>
            <div className="product-card-media" aria-hidden="true">
              {item.coverImageUrl ? (
                <img src={item.coverImageUrl} alt="" loading="lazy" />
              ) : (
                <span className="product-card-placeholder">OPTA</span>
              )}
            </div>
            <div className="product-card-body">
              <p className="product-card-origin">{item.origin}</p>
              <h3>{item.name}</h3>
              <div className="product-card-footer">
                <strong>
                  {item.priceMga !== null
                    ? new Intl.NumberFormat("fr-FR").format(item.priceMga) + " " + item.currency
                    : "Prix à confirmer"}
                </strong>
                <span className="product-card-type">
                  {item.productType === "kit" ? "Kit" : "Article"}
                </span>
              </div>
              <button
                type="button"
                className="button button-danger"
                onClick={() => handleRemove(item.productId)}
              >
                Retirer
              </button>
            </div>
          </article>
        ))}
      </div>

      <Link className="button button-primary" to="/catalogue">
        Parcourir le catalogue
      </Link>
    </section>
  );
}
