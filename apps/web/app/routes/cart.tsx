import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { Link, useLoaderData } from "react-router";
import { cloudflareContext } from "../lib/cloudflare-context";
import {
  cartCount,
  cartTotal,
  clearCart,
  getCart,
  MAX_CART_QUANTITY,
  removeFromCart as removeCartItem,
  updateQuantity as updateCartQuantity,
  type CartItem,
} from "../lib/cart";
import { isCheckoutEnabled } from "../lib/orders";
import { SiteHeader } from "../components/site-header";
import { SiteFooter } from "../components/site-footer";
import type { Route } from "./+types/cart";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Panier — OPTA Madagascar" },
    { name: "description", content: "Votre sélection de produits OPTA." },
    { property: "og:type", content: "website" },
    { property: "og:site_name", content: "OPTA Madagascar" },
    { property: "og:title", content: "Panier — OPTA Madagascar" },
    { name: "twitter:card", content: "summary" },
  ];
}

export async function loader({ context }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  return { checkoutEnabled: isCheckoutEnabled(env) };
}

function CartShell({ children }: { children: ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main className="container" id="main-content" tabIndex={-1}>
        {children}
      </main>
      <SiteFooter />
    </>
  );
}

function formatPrice(price: number | null): string {
  if (price === null) return "Prix à confirmer";
  try {
    return `${new Intl.NumberFormat("fr-FR").format(price)} MGA`;
  } catch {
    return `${price} MGA`;
  }
}

function lineTotal(item: CartItem): number | null {
  if (item.priceMga === null) return null;
  const total = item.priceMga * item.quantity;
  return Number.isSafeInteger(total) ? total : null;
}

export default function CartPage() {
  const { checkoutEnabled } = useLoaderData<typeof loader>();
  const [cart, setCart] = useState<CartItem[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setCart(getCart());
    setHydrated(true);
  }, []);

  function updateQuantity(productId: string, quantity: number): void {
    setCart(updateCartQuantity(productId, quantity));
  }

  function removeFromCart(productId: string): void {
    setCart(removeCartItem(productId));
  }

  function clearCartFn(): void {
    clearCart();
    setCart([]);
  }

  if (!hydrated) {
    return (
      <CartShell>
        <section className="cart-page" aria-label="Panier" aria-busy="true">
          <h1>Mon panier</h1>
          <p>Chargement du panier…</p>
        </section>
      </CartShell>
    );
  }

  if (cart.length === 0) {
    return (
      <CartShell>
        <section className="cart-page">
          <section className="cart-empty" aria-label="Panier vide">
            <p className="eyebrow"><span className="status-dot" /> Panier vide</p>
            <h1>Votre panier est vide</h1>
            <p>Aucun produit n'a été ajouté. Parcourez le catalogue pour composer votre sélection.</p>
            <Link className="button button-primary" to="/catalogue">Continuer vos achats</Link>
          </section>
        </section>
      </CartShell>
    );
  }

  const itemCount = cartCount(cart);
  const total = cartTotal(cart);
  const hasUnknownPrice = cart.some((item) => item.priceMga === null);
  const canCheckout = checkoutEnabled && !hasUnknownPrice;

  return (
    <CartShell>
      <section className="cart-page" aria-label="Panier">
        <header className="cart-header">
          <div>
            <p className="eyebrow"><span className="status-dot" /> Votre sélection</p>
            <h1>Mon panier <span className="cart-count">({itemCount})</span></h1>
          </div>
          <button type="button" className="button button-light" onClick={clearCartFn}>
            Vider le panier
          </button>
        </header>

        <div className="cart-items">
          {cart.map((item) => (
            <article className="cart-item" key={item.productId}>
              <div className="cart-item-media">
                {item.coverImageUrl ? (
                  <img src={item.coverImageUrl} alt={item.name} loading="lazy" decoding="async" />
                ) : (
                  <span className="product-card-placeholder">OPTA</span>
                )}
              </div>
              <div className="cart-item-details">
                <h3>
                  {item.slug ? (
                    <Link className="product-card-link" to={`/catalogue/${item.slug}`}>
                      {item.name}
                    </Link>
                  ) : (
                    item.name
                  )}
                </h3>
                {item.origin ? <p className="cart-item-origin">{item.origin}</p> : null}
                <div className="cart-item-quantity">
                  <span className="cart-quantity-label" id={`cart-qty-${item.productId}`}>
                    Quantité
                  </span>
                  <div
                    className="cart-quantity-control"
                    role="group"
                    aria-labelledby={`cart-qty-${item.productId}`}
                  >
                    <button
                      type="button"
                      className="quantity-btn quantity-btn-minus"
                      aria-label={`Diminuer la quantité de ${item.name}`}
                      onClick={() => updateQuantity(item.productId, item.quantity - 1)}
                      disabled={item.quantity <= 1}
                    >
                      −
                    </button>
                    <span className="quantity-value" aria-live="polite">{item.quantity}</span>
                    <button
                      type="button"
                      className="quantity-btn quantity-btn-plus"
                      aria-label={`Augmenter la quantité de ${item.name}`}
                      onClick={() => updateQuantity(item.productId, item.quantity + 1)}
                      disabled={item.quantity >= MAX_CART_QUANTITY}
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
              <div className="cart-item-price">
                <span>Prix unitaire</span>
                <strong>{formatPrice(item.priceMga)}</strong>
                <span>Sous-total</span>
                <strong>{formatPrice(lineTotal(item))}</strong>
              </div>
              <button
                type="button"
                className="button button-danger cart-item-remove"
                aria-label={`Retirer ${item.name} du panier`}
                onClick={() => removeFromCart(item.productId)}
              >
                Retirer
              </button>
            </article>
          ))}
        </div>

        <div className="cart-footer">
          <div className="cart-summary">
            <p>Total estimé</p>
            <strong>{formatPrice(total)}</strong>
            <small>Le montant final est recalculé par le serveur lors de la commande.</small>
          </div>
          <div className="cart-actions">
            {canCheckout ? (
              <Link className="button button-primary" to="/checkout">Passer la commande</Link>
            ) : (
              <p className="application-note">
                {hasUnknownPrice
                  ? "Un article n'a pas de prix confirmé. Retirez-le avant de passer commande."
                  : "La commande en ligne est momentanément désactivée. Votre panier reste enregistré sur cet appareil."}
              </p>
            )}
            <Link className="text-link" to="/catalogue">Continuer le catalogue</Link>
          </div>
        </div>
      </section>
    </CartShell>
  );
}
