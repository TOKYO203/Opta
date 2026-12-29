import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { addToCart } from "../lib/cart";

export type ProductCardProduct = {
  id: string;
  slug: string;
  name: string;
  cover_image_url: string | null;
  price_mga: number | null;
  compare_at_price_mga: number | null;
  discount_percent: number;
  currency: string;
  origin: string;
  product_type: string;
  is_demo: boolean;
  available?: boolean;
  stock_quantity?: number;
};

function formatPrice(price: number | null, currency: string): string {
  if (price === null) return "Prix à confirmer";
  try {
    return `${new Intl.NumberFormat("fr-FR").format(price)} ${currency}`;
  } catch {
    return `${price} ${currency}`;
  }
}

export function ProductCard({
  product,
  categoryName,
  priority = false,
}: {
  product: ProductCardProduct;
  categoryName?: string;
  priority?: boolean;
}) {
  const [added, setAdded] = useState(false);
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const available = product.available ?? (product.stock_quantity ?? 0) > 0;
  const hasDiscount = Boolean(
    product.discount_percent > 0
    && product.compare_at_price_mga !== null
    && product.compare_at_price_mga > (product.price_mga ?? 0),
  );
  const canAddToCart = available && product.price_mga !== null;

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
    <article className="mkt-product-card">
      <Link
        className="mkt-product-media"
        to={`/catalogue/${product.slug}`}
        aria-label={product.name}
      >
        {product.cover_image_url ? (
          <img
            src={product.cover_image_url}
            alt={product.name}
            width={600}
            height={600}
            loading={priority ? "eager" : "lazy"}
            decoding="async"
          />
        ) : (
          <span className="mkt-product-placeholder">OPTA</span>
        )}
        <span className="mkt-product-badges">
          {hasDiscount ? (
            <span className="mkt-badge mkt-badge-sale">-{product.discount_percent} %</span>
          ) : null}
          {product.is_demo ? <span className="mkt-badge mkt-badge-demo">Démo</span> : null}
        </span>
      </Link>

      <div className="mkt-product-body">
        {categoryName ? <p className="mkt-product-category">{categoryName}</p> : null}
        <h3 className="mkt-product-title">
          <Link to={`/catalogue/${product.slug}`}>{product.name}</Link>
        </h3>
        <div className="mkt-product-price-row">
          <strong className="mkt-product-price">
            {formatPrice(product.price_mga, product.currency)}
          </strong>
          {hasDiscount ? (
            <s className="mkt-product-old-price">
              {formatPrice(product.compare_at_price_mga, product.currency)}
            </s>
          ) : null}
        </div>
        <p className={`mkt-product-stock${available ? " is-in" : " is-out"}`}>
          <span aria-hidden="true" />
          {available ? "En stock" : "Rupture de stock"}
        </p>
        <button
          className="mkt-product-add"
          type="button"
          onClick={handleAddToCart}
          disabled={!canAddToCart || added}
        >
          {!available
            ? "Indisponible"
            : product.price_mga === null
              ? "Prix à confirmer"
              : added
                ? "Ajouté ✓"
                : "Ajouter au panier"}
        </button>
      </div>
    </article>
  );
}
