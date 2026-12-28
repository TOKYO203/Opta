import { useEffect, useState } from "react";
import { Link, useLoaderData } from "react-router";
import { cloudflareContext } from "../lib/cloudflare-context";
import { getCart, saveCart, cartTotal, cartCount, clearCart, removeFromCart as removeCartItem, updateQuantity as updateCartQuantity, type CartItem } from "../lib/cart";
import { getSupabaseConfig } from "../lib/supabase";
import type { Route } from "./+types/cart";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Panier — OPTA Madagascar" },
    { name: "description", content: "Votre sélection de produits OPTA en préparation." },
    { property: "og:type", content: "website" },
    { property: "og:site_name", content: "OPTA Madagascar" },
    { property: "og:title", content: "Panier — OPTA Madagascar" },
    { name: "twitter:card", content: "summary" },
  ];
}

export async function loader({ context }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  return { configured: !!getSupabaseConfig(env) };
}

function formatPrice(price: number | null): string {
  if (price === null) return "Prix à confirmer";
  return new Intl.NumberFormat("fr-FR").format(price) + " MGA";
}

export default function CartPage() {
  const { configured } = useLoaderData<typeof loader>();
  const [cart, setCart] = useState<CartItem[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setCart(getCart());
    setHydrated(true);
  }, []);

  function updateQuantity(productId: string, quantity: number): void {
    const next = updateCartQuantity(productId, quantity);
    setCart(next);
  }

  function removeFromCart(productId: string): void {
    setCart(removeCartItem(productId));
  }

  function clearCartFn(): void {
    clearCart();
    setCart([]);
  }

  if (!hydrated) {
    return <section className="cart-page" aria-label="Panier" aria-busy="true"><h1>Mon panier</h1><p>Chargement du panier…</p></section>;
  }

  const itemCount = cartCount(cart);
  const total = cartTotal(cart);

  if (cart.length === 0) {
    return (
      <section className="cart-empty" aria-label="Panier vide">
        <p className="eyebrow"><span className="status-dot" /> Panier vide</p>
        <h1>Votre panier est vide</h1>
        <p>Aucun produit n'a été ajouté. Parcourir le catalogue pour ajouter des articles.</p>
        <Link className="button button-primary" to="/">Continuer vos achats</Link>
      </section>
    );
  }

  return (
    <section className="cart-page" aria-label="Panier">
      <header className="cart-header">
        <h1>Mon panier <span className="cart-count">({itemCount})</span></h1>
        <button type="button" className="button button-light" onClick={clearCartFn}>Vider le panier</button>
      </header>

      <div className="cart-items">
        {cart.map((item) => (
          <article className="cart-item" key={item.productId}>
            <div className="cart-item-media">
              {item.coverImageUrl ? <img src={item.coverImageUrl} alt={item.name} loading="lazy" /> : <span className="product-card-placeholder">OPTA</span>}
            </div>
            <div className="cart-item-details">
              <h3>{item.name}</h3>
              <p className="cart-item-origin">{item.origin}</p>
              <div className="cart-item-quantity">
                <label>Quantité</label>
                <div className="quantity-control">
                  <button type="button" className="quantity-btn-minus" aria-label={`Diminuer la quantité de ${item.name}`} onClick={() => updateQuantity(item.productId, Math.max(1, item.quantity - 1))}>-</button>
                  <span className="quantity-value" aria-live="polite">{item.quantity}</span>
                  <button type="button" className="quantity-btn-plus" aria-label={`Augmenter la quantité de ${item.name}`} onClick={() => updateQuantity(item.productId, item.quantity + 1)}>+</button>
                </div>
              </div>
            </div>
            <div className="cart-item-price">{formatPrice(item.priceMga)}</div>
            <button type="button" className="button button-danger" onClick={() => removeFromCart(item.productId)}>Retirer</button>
          </article>
        ))}
      </div>

      <div className="cart-footer">
        <div className="cart-summary"><p>Total</p><strong>{formatPrice(total)}</strong></div>
        <div className="cart-actions">
          {configured ? <Link className="button button-primary" to="/checkout">Passer la commande</Link> : <p className="application-note">Service commande non encore configuré. Les produits restent en sélection.</p>}
        </div>
      </div>
    </section>
  );
}
