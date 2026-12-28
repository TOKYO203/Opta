import { useState, useEffect } from "react";
import { Link, useLoaderData, useParams } from "react-router";
import { cloudflareContext } from "../lib/cloudflare-context";
import { loadCatalogue, loadProductAssets } from "../lib/supabase";
import { addToCart } from "../lib/cart";
import { addToWishlist, isInWishlist, removeFromWishlist } from "../lib/wishlist";
import { getReviews, submitReview, averageRating } from "../lib/reviews";
import type { Review } from "../lib/reviews";
import type { Route } from "./+types/product-detail";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Produit — OPTA Madagascar" },
    { name: "description", content: "Détails du produit OPTA." },
    { property: "og:type", content: "website" },
    { property: "og:site_name", content: "OPTA Madagascar" },
    { property: "og:title", content: "Produit — OPTA Madagascar" },
    { name: "twitter:card", content: "summary" },
  ];
}

export async function loader({ context, params }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  const catalogue = await loadCatalogue(env);
  const product = catalogue.products.find((candidate) => candidate.slug === params.slug);
  const assets = product
    ? await loadProductAssets(env, product.id)
    : { images: [], variants: [] };
  // Only the public Supabase client configuration may cross the server/client boundary.
  const runtimeEnv = env as { SUPABASE_URL?: string; SUPABASE_ANON_KEY?: string };
  const publicSupabaseConfig = {
    SUPABASE_URL: typeof runtimeEnv.SUPABASE_URL === "string" ? runtimeEnv.SUPABASE_URL : "",
    SUPABASE_ANON_KEY: typeof runtimeEnv.SUPABASE_ANON_KEY === "string" ? runtimeEnv.SUPABASE_ANON_KEY : "",
  };
  return {
    ...catalogue,
    images: assets.images,
    variants: assets.variants,
    publicSupabaseConfig,
  };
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
    return new Intl.NumberFormat("fr-FR").format(price) + " " + currency;
  } catch {
    return `${price} ${currency}`;
  }
}

function ratingStars(rating: number): string {
  return "★".repeat(rating) + "☆".repeat(5 - rating);
}


export default function ProductDetailPage() {
  const { products, images, variants, configured, publicSupabaseConfig, error } = useLoaderData<typeof loader>();
  const params = useParams();
  const slug = params.slug || "";
  const product = products.find((p) => p.slug === slug);
  const gallery = images.length > 0
    ? images.map((image) => image.url)
    : product?.cover_image_url
      ? [product.cover_image_url]
      : [];

  const [adding, setAdding] = useState(false);
  const [selectedImage, setSelectedImage] = useState(0);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [reviewUserName, setReviewUserName] = useState("");
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [inWishlistState, setInWishlistState] = useState(false);

  const selectedImageUrl = gallery[selectedImage] ?? gallery[0] ?? null;
  const hasDiscount = Boolean(
    product
    && product.discount_percent > 0
    && product.compare_at_price_mga !== null
    && product.compare_at_price_mga > (product.price_mga ?? 0),
  );

  useEffect(() => {
    if (product) {
      setInWishlistState(isInWishlist(product.id));
      // Fetch reviews
      getReviews(publicSupabaseConfig, product.id).then(setReviews).catch(() => setReviews([]));
    }
  }, [product?.id]);

  function handleAddToCart() {
    if (!product) return;
    setAdding(true);
    addToCart({
      productId: product.id,
      name: product.name,
      priceMga: product.price_mga,
      currency: product.currency,
      quantity: 1,
      coverImageUrl: product.cover_image_url,
      origin: product.origin,
      productType: product.product_type,
    });
    setTimeout(() => setAdding(false), 1500);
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
        priceMga: product.price_mga,
        currency: product.currency,
        coverImageUrl: product.cover_image_url,
        origin: product.origin,
        productType: product.product_type,
      });
      setInWishlistState(true);
    }
  }

  async function handleSubmitReview() {
    if (!product) return;
    setReviewError(null);
    setSubmittingReview(true);

    if (!reviewUserName.trim()) {
      setReviewError("Votre nom est requis.");
      setSubmittingReview(false);
      return;
    }
    if (!reviewComment.trim()) {
      setReviewError("Votre commentaire est requis.");
      setSubmittingReview(false);
      return;
    }

    const result = await submitReview(publicSupabaseConfig, {
      productId: product.id,
      userId: null,
      userName: reviewUserName,
      rating: reviewRating,
      comment: reviewComment,
    });

    if (result.ok) {
      // Refresh reviews
      const newReviews = await getReviews(publicSupabaseConfig, product.id);
      setReviews(newReviews);
      setShowReviewForm(false);
      setReviewComment("");
      setReviewUserName("");
      setReviewRating(5);
    } else {
      setReviewError(result.error);
    }
    setSubmittingReview(false);
  }

  if (error) {
    return (
      <section className="product-empty" aria-label="Produit indisponible">
        <p className="eyebrow"><span className="status-dot" /> Service indisponible</p>
        <h1>Impossible de charger ce produit</h1>
        <p>Le catalogue ne peut pas être vérifié pour le moment. Réessayez dans quelques instants.</p>
        <Link className="button button-primary" to="/catalogue">
          Retour au catalogue
        </Link>
      </section>
    );
  }

  if (!product) {
    return (
      <section className="product-empty" aria-label="Produit non trouvé">
        <p className="eyebrow"><span className="status-dot" /> Produit non trouvé</p>
        <h1>Ce produit n'existe pas</h1>
        <p>Le produit demandé n'a pas été trouvé dans le catalogue.</p>
        <Link className="button button-primary" to="/catalogue">
          Retour au catalogue
        </Link>
      </section>
    );
  }

  return (
    <section className="product-detail" aria-label="Détail du produit">
      <div className="product-detail-grid">
        <div className="product-detail-media">
          <div className="product-detail-main-image">
            {selectedImageUrl ? (
              <img src={selectedImageUrl} alt={product.name} />
            ) : (
              <span className="product-card-placeholder">OPTA</span>
            )}
          </div>
          {gallery.length > 1 ? (
            <div className="product-detail-gallery" aria-label="Photos du produit">
              {gallery.map((url, index) => (
                <button
                  type="button"
                  key={`${url}-${index}`}
                  className={index === selectedImage ? "product-detail-thumb product-detail-thumb-active" : "product-detail-thumb"}
                  onClick={() => setSelectedImage(index)}
                  aria-label={`Afficher la photo ${index + 1}`}
                  aria-pressed={index === selectedImage}
                >
                  <img src={url} alt="" />
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div className="product-detail-info">
          <p className="product-card-origin">{originLabels[product.origin] ?? product.origin}</p>
          <h1>{product.name}</h1>
          {product.short_description ? <p className="product-detail-short">{product.short_description}</p> : null}

          <div className="product-detail-price">
            {hasDiscount ? (
              <s>{formatPrice(product.compare_at_price_mga ?? product.price_mga, product.currency)}</s>
            ) : null}
            <strong>{formatPrice(product.price_mga, product.currency)}</strong>
            {hasDiscount ? (
              <span className="product-discount-badge">-{product.discount_percent} %</span>
            ) : null}
            <span className="product-card-type">{product.product_type === "kit" ? "Kit" : "Article"}</span>
          </div>

          {variants.length > 0 ? (
            <div className="product-detail-variants">
              <h2>Variantes disponibles</h2>
              <ul>
                {variants.map((variant) => (
                  <li key={variant.id}>{variant.name}</li>
                ))}
              </ul>
            </div>
          ) : null}

          {product.description ? (
            <div className="product-detail-description">
              <h2>Description</h2>
              <p>{product.description}</p>
            </div>
          ) : null}

          <div className="product-detail-actions">
            <button
              type="button"
              className="button button-primary"
              onClick={handleAddToCart}
              disabled={adding}
            >
              {adding ? "Ajouté ✓" : "Ajouter au panier"}
            </button>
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

          {!configured ? (
            <p className="application-note">
              Le catalogue n'est pas encore relié à la base de données.
            </p>
          ) : null}
        </div>
      </div>

      {configured && reviews.length > 0 ? (
        <div className="product-detail-reviews">
          <h3>Commentaires ({reviews.length})</h3>
          <p className="product-detail-average">{averageRating(reviews)} / 5 étoiles</p>
          <div className="product-detail-reviews-list">
            {reviews.map((review) => (
              <div className="product-detail-review-item" key={review.id}>
                <p><strong>{review.userName}</strong> {ratingStars(review.rating)}</p>
                {review.comment && <p>{review.comment}</p>}
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {configured && reviews.length === 0 ? (
        <p className="application-note">
          Soyez le premier à commenter ce produit.
        </p>
      ) : null}

      {configured ? (
        <div className="product-review-form-container">
          {!showReviewForm ? (
            <button
              type="button"
              className="button button-light"
              onClick={() => setShowReviewForm(true)}
            >
              Laisser un commentaire
            </button>
          ) : (
            <div className="product-review-form">
              <h4>Laisser un commentaire</h4>
              <p>Votre nom</p>
              <input
                type="text"
                placeholder="Votre nom"
                value={reviewUserName}
                onChange={(e) => setReviewUserName(e.target.value)}
                required
              />
              <p>Note sur 5</p>
              <div className="product-review-rating">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    className={star <= reviewRating ? "button button-primary" : "button button-light"}
                    onClick={() => setReviewRating(star)}
                  >
                    ⭐
                  </button>
                ))}
              </div>
              <p>Votre commentaire</p>
              <textarea
                placeholder="Votre commentaire..."
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                required
                rows={3}
              />
              {reviewError ? (
                <p className="application-error">{reviewError}</p>
              ) : null}
              <div className="product-review-form-actions">
                <button
                  type="button"
                  className="button button-primary"
                  onClick={handleSubmitReview}
                  disabled={submittingReview}
                >
                  {submittingReview ? "Envoi..." : "Publier"}
                </button>
                <button
                  type="button"
                  className="button button-light"
                  onClick={() => setShowReviewForm(false)}
                >
                  Annuler
                </button>
              </div>
            </div>
          )}
        </div>
      ) : null}

      <Link className="button button-light" to="/catalogue">
        Retour au catalogue
      </Link>
    </section>
  );
}
