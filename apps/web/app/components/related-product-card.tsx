import { Link } from "react-router";
import type { CatalogueProduct } from "../lib/supabase";

function formatPrice(price: number | null, currency: string): string {
  if (price === null) return "Prix à confirmer";
  try {
    return `${new Intl.NumberFormat("fr-FR").format(price)} ${currency}`;
  } catch {
    return `${price} ${currency}`;
  }
}

export function RelatedProductCard({ product }: { product: CatalogueProduct }) {
  const hasDiscount = Boolean(
    product.discount_percent > 0
    && product.compare_at_price_mga !== null
    && product.compare_at_price_mga > (product.price_mga ?? 0),
  );
  return (
    <article className="related-card">
      <div className="related-card-media">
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
      </div>
      <div className="related-card-body">
        <h3><Link to={`/catalogue/${product.slug}`}>{product.name}</Link></h3>
        <div className="related-card-price">
          {hasDiscount ? (
            <s>{formatPrice(product.compare_at_price_mga, product.currency)}</s>
          ) : null}
          <strong>{formatPrice(product.price_mga, product.currency)}</strong>
        </div>
        <p
          className={`related-card-availability${product.stock_quantity > 0 ? " is-available" : " is-unavailable"}`}
        >
          {product.stock_quantity > 0 ? "En stock" : "Rupture de stock"}
        </p>
        <Link className="text-link" to={`/catalogue/${product.slug}`}>
          Consulter <span aria-hidden="true">→</span>
        </Link>
      </div>
    </article>
  );
}
