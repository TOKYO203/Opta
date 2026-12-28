import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import type { HomeFeedProduct } from "../lib/supabase";
import { addToCart } from "../lib/cart";

function formatPrice(price: number | null, currency: string): string {
  if (price === null) return "Prix à confirmer";
  try {
    return `${new Intl.NumberFormat("fr-FR").format(price)} ${currency}`;
  } catch {
    return `${price} ${currency}`;
  }
}

export function FeedProductCard({
  product,
  categoryName,
}: {
  product: HomeFeedProduct;
  categoryName: string;
}) {
  const [added, setAdded] = useState(false);
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasDiscount = Boolean(
    product.discount_percent > 0
    && product.compare_at_price_mga !== null
    && product.compare_at_price_mga > (product.price_mga ?? 0),
  );
  const canAddToCart = product.available && product.price_mga !== null;
  const description =
    product.short_description?.trim()
    || product.description?.trim()
    || "Description à découvrir sur la fiche produit.";

  useEffect(() => {
    return () => {
      if (resetTimer.current) clearTimeout(resetTimer.current);
    };
  }, []);

  function handleAddToCart() {
    if (!canAddToCart) return;
    addToCart({
      productId: product.id,
      name: product.name,
      slug: product.slug,
      priceMga: product.price_mga,
      currency: product.currency,
      quantity: 1,
      coverImageUrl: product.cover_image_url,
      origin: product.origin,
      productType: product.product_type,
    });
    setAdded(true);
    if (resetTimer.current) clearTimeout(resetTimer.current);
    resetTimer.current = setTimeout(() => setAdded(false), 1500);
  }

  return (
    <article className="feed-card">
      <div className="feed-card-media">
        {product.cover_image_url ? (
          <img
            src={product.cover_image_url}
            alt={product.name}
            loading="lazy"
            decoding="async"
          />
        ) : (
          <span className="feed-card-placeholder">OPTA</span>
        )}
        <div className="feed-card-badges">
          {hasDiscount ? (
            <span className="feed-card-promo">-{product.discount_percent} %</span>
          ) : (
            <span />
          )}
          <span
            className={`feed-card-availability${product.available ? " is-available" : " is-unavailable"}`}
          >
            {product.available ? "En stock" : "Rupture de stock"}
          </span>
        </div>
      </div>

      <div className="feed-card-body">
        <p className="feed-card-category">{categoryName}</p>
        <h3 className="feed-card-title">
          <Link to={`/catalogue/${product.slug}`}>{product.name}</Link>
        </h3>
        <p className="feed-card-description">{description}</p>

        <div className="feed-card-price">
          <span className="feed-card-price-label">
            {hasDiscount ? "Prix promotionnel" : "Prix"}
          </span>
          <div className="feed-card-price-values">
            <strong>{formatPrice(product.price_mga, product.currency)}</strong>
            {hasDiscount ? (
              <s>{formatPrice(product.compare_at_price_mga, product.currency)}</s>
            ) : null}
          </div>
        </div>

        <div className="feed-card-actions">
          <Link className="button button-primary" to={`/catalogue/${product.slug}`}>
            Consulter
          </Link>
          <button
            className="button feed-card-add"
            type="button"
            onClick={handleAddToCart}
            disabled={!canAddToCart || added}
          >
            {!product.available
              ? "Indisponible"
              : product.price_mga === null
                ? "Prix à confirmer"
                : added
                  ? "Ajouté ✓"
                  : "Ajouter au panier"}
          </button>
        </div>
      </div>
    </article>
  );
}
