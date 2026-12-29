import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { data, Link, useLoaderData, useLocation } from "react-router";
import { cloudflareContext } from "../lib/cloudflare-context";
import { loadProductDetail } from "../lib/supabase";
import { addToCart, getCart, MAX_CART_QUANTITY } from "../lib/cart";
import { addToWishlist, isInWishlist, removeFromWishlist } from "../lib/wishlist";
import { averageRating, getReviews } from "../lib/reviews";
import type { Review } from "../lib/reviews";
import { isProductQuantityValid, parseProductQuantity } from "../lib/product-quantity";
import { SiteHeader } from "../components/site-header";
import { SiteFooter } from "../components/site-footer";
import { ProductCard } from "../components/product-card";
import { DemoNotice } from "../components/demo-notice";
import type { Route } from "./+types/product-detail";

export function meta({ loaderData }: Route.MetaArgs) {
  const product = loaderData?.product ?? null;
  const title = product ? `${product.name} — OPTA Madagascar` : "Produit — OPTA Madagascar";
  const description =
    product?.short_description
    ?? product?.description?.slice(0, 160)
    ?? "Découvrez les produits et kits publiés par OPTA.";
  return [
    { title },
    { name: "description", content: description },
    { property: "og:type", content: "product" },
    { property: "og:site_name", content: "OPTA Madagascar" },
    { property: "og:title", content: title },
    { property: "og:description", content: description },
    { name: "twitter:card", content: "summary" },
  ];
}

export async function loader({ context, params }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  const detail = await loadProductDetail(env, params.slug ?? "");
  // Only the public Supabase client configuration may cross the server/client boundary.
  const runtimeEnv = env as { SUPABASE_URL?: string; SUPABASE_ANON_KEY?: string };
  const publicSupabaseConfig = {
    SUPABASE_URL: typeof runtimeEnv.SUPABASE_URL === "string" ? runtimeEnv.SUPABASE_URL : "",
    SUPABASE_ANON_KEY: typeof runtimeEnv.SUPABASE_ANON_KEY === "string" ? runtimeEnv.SUPABASE_ANON_KEY : "",
  };
  const payload = { ...detail, publicSupabaseConfig };
  if (detail.configured && !detail.error && !detail.product) {
    return data(payload, { status: 404 });
  }
  return data(payload);
}

const originLabels: Record<string, string> = {
  made_in_madagascar: "Fabriqué à Madagascar",
  transformed_in_madagascar: "Transformé à Madagascar",
  imported: "Importé",
  to_confirm: "Origine à confirmer",
};

function formatPrice(price: number | null, currency: string): string {
  if (price === null) return "Prix à confirmer";
  try {
    return `${new Intl.NumberFormat("fr-FR").format(price)} ${currency}`;
  } catch {
    return `${price} ${currency}`;
  }
}

function ratingStars(rating: number): string {
  return "★".repeat(rating) + "☆".repeat(5 - rating);
}

function ProductPageShell({ children }: { children: ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main className="container mkt-page mkt-product-page" id="main-content" tabIndex={-1}>
        {children}
      </main>
      <SiteFooter />
    </>
  );
}

export default function ProductDetailPage() {
  const {
    product,
    images,
    variants,
    similar,
    category,
    sellerName,
    configured,
    error,
    publicSupabaseConfig,
  } = useLoaderData<typeof loader>();
  const location = useLocation();

  const [selectedImage, setSelectedImage] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [quantityError, setQuantityError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [inWishlistState, setInWishlistState] = useState(false);
  const [reviews, setReviews] = useState<Review[]>([]);
  const addTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const gallery = useMemo(() => {
    if (!product) return [];
    if (images.length > 0) {
      return images.map((image) => ({
        url: image.url,
        alt: image.alt_text?.trim() || product.name,
      }));
    }
    return product.cover_image_url
      ? [{ url: product.cover_image_url, alt: product.name }]
      : [];
  }, [product?.id, images]);

  const selectedImageData = gallery[selectedImage] ?? gallery[0] ?? null;
  const hasDiscount = Boolean(
    product
    && product.discount_percent > 0
    && product.compare_at_price_mga !== null
    && product.compare_at_price_mga > (product.price_mga ?? 0),
  );
  const stockQuantity = product ? Math.max(0, product.stock_quantity) : 0;
  const selectableMaximum = Math.min(Math.max(1, stockQuantity), MAX_CART_QUANTITY);
  const isAvailable = Boolean(product && stockQuantity > 0);
  const canAddToCart = Boolean(product && isAvailable && product.price_mga !== null);

  const descriptionParagraphs = useMemo(
    () =>
      product?.description
        ?.split(/\n{2,}/)
        .map((paragraph) => paragraph.trim())
        .filter(Boolean) ?? [],
    [product?.description],
  );

  useEffect(() => {
    if (!product) {
      setReviews([]);
      setInWishlistState(false);
      return;
    }
    setSelectedImage(0);
    setQuantity(1);
    setQuantityError(null);
    setAdding(false);
    setInWishlistState(isInWishlist(product.id));
    getReviews(publicSupabaseConfig, product.id).then(setReviews).catch(() => setReviews([]));
  }, [product?.id]);

  useEffect(() => {
    return () => {
      if (addTimer.current) clearTimeout(addTimer.current);
    };
  }, []);

  function handleQuantityChange(raw: string) {
    const parsed = parseProductQuantity(raw, selectableMaximum);
    setQuantity(parsed.quantity);
    setQuantityError(parsed.error);
  }

  function adjustQuantity(delta: -1 | 1) {
    setQuantityError(null);
    setQuantity((current) =>
      Math.min(selectableMaximum, Math.max(1, current + delta)),
    );
  }

  function handleAddToCart() {
    if (!product) return;
    if (!isAvailable) {
      setQuantityError("Ce produit n'est pas disponible actuellement.");
      return;
    }
    if (!isProductQuantityValid(quantity, selectableMaximum)) {
      setQuantityError(`La quantité doit être comprise entre 1 et ${selectableMaximum}.`);
      return;
    }

    const existingQuantity =
      getCart().find((item) => item.productId === product.id)?.quantity ?? 0;
    const remaining = Math.min(stockQuantity, MAX_CART_QUANTITY) - existingQuantity;
    if (remaining <= 0) {
      setQuantityError("La quantité disponible est déjà dans votre panier.");
      return;
    }
    if (quantity > remaining) {
      const plural = remaining > 1 ? "s" : "";
      setQuantityError(`Vous pouvez encore ajouter ${remaining} unité${plural}.`);
      return;
    }

    setQuantityError(null);
    setAdding(true);
    addToCart({
      productId: product.id,
      name: product.name,
      slug: product.slug,
      priceMga: product.price_mga,
      currency: product.currency,
      quantity,
      coverImageUrl: product.cover_image_url,
      origin: product.origin,
      productType: product.product_type,
    });
    if (addTimer.current) clearTimeout(addTimer.current);
    addTimer.current = setTimeout(() => setAdding(false), 1500);
  }

  function handleWishlistToggle() {
    if (!product) return;
    if (inWishlistState) {
      removeFromWishlist(product.id);
      setInWishlistState(false);
    } else {
      addToWishlist({
        productId: product.id,
        name: product.name,
        slug: product.slug,
        priceMga: product.price_mga,
        currency: product.currency,
        coverImageUrl: product.cover_image_url,
        origin: product.origin,
        productType: product.product_type,
      });
      setInWishlistState(true);
    }
  }

  if (error) {
    return (
      <ProductPageShell>
        <section className="product-empty" aria-label="Produit indisponible">
          <p className="eyebrow"><span className="status-dot" /> Service indisponible</p>
          <h1>Impossible de charger ce produit</h1>
          <p>Le catalogue ne peut pas être vérifié pour le moment. Réessayez dans quelques instants.</p>
          <div className="product-empty-actions">
            <a className="button button-primary" href={location.pathname}>Réessayer</a>
            <Link className="button button-light" to="/catalogue">Retour au catalogue</Link>
          </div>
        </section>
      </ProductPageShell>
    );
  }

  if (!configured) {
    return (
      <ProductPageShell>
        <section className="product-empty" aria-label="Catalogue non connecté">
          <p className="eyebrow"><span className="status-dot" /> Catalogue non connecté</p>
          <h1>Le catalogue n'est pas encore connecté</h1>
          <p>La fiche produit ne peut pas être consultée tant que le catalogue n'est pas relié à sa base de données.</p>
          <Link className="button button-primary" to="/catalogue">Retour au catalogue</Link>
        </section>
      </ProductPageShell>
    );
  }

  if (!product) {
    return (
      <ProductPageShell>
        <section className="product-empty" aria-label="Produit non trouvé">
          <p className="eyebrow"><span className="status-dot" /> Produit non trouvé</p>
          <h1>Ce produit n'existe pas</h1>
          <p>Le produit demandé n'a pas été trouvé dans le catalogue public.</p>
          <Link className="button button-primary" to="/catalogue">Retour au catalogue</Link>
        </section>
      </ProductPageShell>
    );
  }

  return (
    <ProductPageShell>
      <section className="product-detail" aria-label="Détail du produit">
        <nav className="mkt-breadcrumb" aria-label="Fil d'Ariane">
          <Link to="/">Accueil</Link>
          <span aria-hidden="true">/</span>
          <Link to="/catalogue">Catalogue</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{product.name}</span>
        </nav>

        {product.is_demo ? <DemoNotice /> : null}

        <div className="product-detail-grid">
          <div className="product-detail-media">
            <div className="product-detail-main-image">
              {selectedImageData ? (
                <img src={selectedImageData.url} alt={selectedImageData.alt} />
              ) : (
                <span className="product-card-placeholder">OPTA</span>
              )}
              {hasDiscount ? (
                <span className="product-detail-promo-badge">
                  -{product.discount_percent} %
                </span>
              ) : null}
            </div>
            {gallery.length > 1 ? (
              <div className="product-detail-gallery" aria-label="Photos du produit">
                {gallery.map((image, index) => (
                  <button
                    type="button"
                    key={`${image.url}-${index}`}
                    className={index === selectedImage ? "product-detail-thumb product-detail-thumb-active" : "product-detail-thumb"}
                    onClick={() => setSelectedImage(index)}
                    aria-label={`Afficher la photo ${index + 1}`}
                    aria-pressed={index === selectedImage}
                  >
                    <img src={image.url} alt="" />
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          <div className="product-detail-info">
            <div className="mkt-pd-meta">
              {category ? (
                <Link to={`/catalogue?categorie=${encodeURIComponent(category.slug)}`}>
                  {category.name}
                </Link>
              ) : null}
              <span>{originLabels[product.origin] ?? product.origin}</span>
              <span>{product.product_type === "kit" ? "Kit" : "Article"}</span>
              {product.is_demo ? <span className="mkt-badge mkt-badge-demo">Démo</span> : null}
            </div>
            <h1>{product.name}</h1>
            {product.short_description ? (
              <p className="product-detail-short">{product.short_description}</p>
            ) : null}

            <div className="product-detail-price">
              {hasDiscount ? (
                <span className="product-detail-price-label">Prix promotionnel</span>
              ) : null}
              <div className="product-detail-price-values">
                {hasDiscount ? (
                  <s>{formatPrice(product.compare_at_price_mga ?? product.price_mga, product.currency)}</s>
                ) : null}
                <strong>{formatPrice(product.price_mga, product.currency)}</strong>
                {hasDiscount ? (
                  <span className="product-discount-badge">-{product.discount_percent} %</span>
                ) : null}
              </div>
            </div>

            <div className={`product-detail-availability${isAvailable ? " is-available" : " is-unavailable"}`}>
              <span className="product-detail-availability-dot" aria-hidden="true" />
              <strong>{isAvailable ? "En stock" : "Rupture de stock"}</strong>
              <span>
                {isAvailable
                  ? `${stockQuantity} unité${stockQuantity > 1 ? "s" : ""} disponible${stockQuantity > 1 ? "s" : ""}`
                  : "Ce produit n'est pas disponible actuellement."}
              </span>
            </div>

            <p className="mkt-pd-seller">
              Vendu par <strong>{sellerName ?? "OPTA"}</strong>
            </p>

            {variants.length > 0 ? (
              <div className="product-detail-variants">
                <h2>Variantes</h2>
                <ul>
                  {variants.map((variant) => (
                    <li
                      key={variant.id}
                      className={variant.stock_quantity > 0 ? "is-available" : "is-unavailable"}
                    >
                      <span>{variant.name}</span>
                      <small>
                        {variant.stock_quantity > 0
                          ? `${variant.stock_quantity} en stock`
                          : "Rupture"}
                      </small>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div className="product-detail-purchase">
              <div className="product-quantity-field">
                <label htmlFor="product-quantity">Quantité</label>
                <div className="product-quantity-control">
                  <button
                    type="button"
                    onClick={() => adjustQuantity(-1)}
                    disabled={!canAddToCart || quantity <= 1}
                    aria-label="Diminuer la quantité"
                  >
                    −
                  </button>
                  <input
                    id="product-quantity"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={selectableMaximum}
                    step={1}
                    value={quantity}
                    onChange={(event) => handleQuantityChange(event.target.value)}
                    disabled={!canAddToCart}
                    aria-invalid={quantityError ? true : undefined}
                    aria-describedby={
                      quantityError
                        ? "product-quantity-help product-quantity-error"
                        : "product-quantity-help"
                    }
                  />
                  <button
                    type="button"
                    onClick={() => adjustQuantity(1)}
                    disabled={!canAddToCart || quantity >= selectableMaximum}
                    aria-label="Augmenter la quantité"
                  >
                    +
                  </button>
                </div>
                <span id="product-quantity-help" className="product-quantity-help">
                  {isAvailable
                    ? `Maximum ${Math.min(stockQuantity, MAX_CART_QUANTITY)} par commande`
                    : "Produit indisponible"}
                </span>
              </div>

              <button
                type="button"
                className="button button-primary product-detail-add"
                onClick={handleAddToCart}
                disabled={!canAddToCart || adding}
              >
                {!isAvailable
                  ? "Indisponible"
                  : product.price_mga === null
                    ? "Prix à confirmer"
                    : adding
                      ? "Ajouté ✓"
                      : "Ajouter au panier"}
              </button>
            </div>

            {quantityError ? (
              <p id="product-quantity-error" className="product-quantity-error" role="alert">
                {quantityError}
              </p>
            ) : null}

            <div className="product-detail-actions">
              <button
                type="button"
                className="button button-light"
                onClick={handleWishlistToggle}
              >
                {inWishlistState ? "Retiré de la wishlist" : "Ajouter à la wishlist"}
              </button>
              <Link className="button button-light" to="/panier">
                Voir le panier
              </Link>
            </div>
          </div>
        </div>

        {descriptionParagraphs.length > 0 ? (
          <section className="product-detail-description" aria-labelledby="product-description-title">
            <h2 id="product-description-title">Description</h2>
            {descriptionParagraphs.map((paragraph, index) => (
              <p key={index}>{paragraph}</p>
            ))}
          </section>
        ) : null}

        {similar.length > 0 ? (
          <section className="mkt-home-section mkt-product-similar" aria-labelledby="product-related-title">
            <header className="mkt-section-heading">
              <div>
                <p className="mkt-section-kicker">À découvrir</p>
                <h2 id="product-related-title">Produits similaires</h2>
              </div>
              <Link className="mkt-section-link" to="/catalogue">Tout le catalogue <span aria-hidden="true">→</span></Link>
            </header>
            <div className="mkt-product-grid">
              {similar.map((related) => (
                <ProductCard key={related.id} product={related} />
              ))}
            </div>
          </section>
        ) : null}

        {reviews.length > 0 ? (
          <section className="mkt-product-reviews" aria-labelledby="product-reviews-title">
            <h2 id="product-reviews-title">Avis clients</h2>
            <p className="product-detail-average">{averageRating(reviews)} / 5 étoiles</p>
            <div className="product-detail-reviews-list">
              {reviews.map((review) => (
                <div className="product-detail-review-item" key={review.id}>
                  <p><strong>{review.userName}</strong> {ratingStars(review.rating)}</p>
                  {review.comment ? <p>{review.comment}</p> : null}
                </div>
              ))}
            </div>
          </section>
        ) : null}

        <Link className="mkt-button mkt-button-secondary" to="/catalogue">
          Retour au catalogue
        </Link>
      </section>
    </ProductPageShell>
  );
}
