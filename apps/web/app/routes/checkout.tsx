import { useState, useRef, useEffect } from "react";
import { Link, useLoaderData } from "react-router";
import { cloudflareContext } from "../lib/cloudflare-context";
import { createOrder } from "../lib/orders";
import { getSupabaseConfig } from "../lib/supabase";

import { getCart, cartTotal, clearCart, type CartItem } from "../lib/cart";
import { SiteHeader } from "../components/site-header";
import { SiteFooter } from "../components/site-footer";
import type { Route } from "./+types/checkout";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Reglement — OPTA Madagascar" },
    { name: "description", content: "Reglez votre commande et choisissez le mode de paiement." },
    { property: "og:type", content: "website" },
    { property: "og:site_name", content: "OPTA Madagascar" },
    { property: "og:title", content: "Reglement — OPTA Madagascar" },
    { name: "twitter:card", content: "summary" },
  ];
}

export async function loader({ context }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  const config = getSupabaseConfig(env);
  return { configured: !!config, env };
}

interface CheckoutFormData {
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  paymentMethod: "cash_on_delivery" | "mobile_money" | "bank_transfer";
}

export default function CheckoutPage() {
  const { configured, env } = useLoaderData<typeof loader>();
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartHydrated, setCartHydrated] = useState(false);

  useEffect(() => {
    setCart(getCart());
    setCartHydrated(true);
  }, []);
  const [form, setForm] = useState<CheckoutFormData>({
    customerName: "",
    customerPhone: "",
    deliveryAddress: "",
    paymentMethod: "cash_on_delivery",
  });
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const addressRef = useRef<HTMLTextAreaElement>(null);

  function validateForm(): boolean {
    let valid = true;
    if (form.customerName.length < 2) {
      setError("Votre nom est requis");
      valid = false;
    }
    if (form.customerPhone.length < 8) {
      setError("Votre téléphone est requis");
      valid = false;
    }
    if (form.deliveryAddress.length < 5) {
      setError("Votre adresse de livraison est requise");
      valid = false;
    }
    return valid;
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!validateForm()) return;

    setSubmitting(true);
    setError(null);

    const items = cart.map((c) => ({
      productSubmissionId: c.productId,
      titleSnapshot: c.name,
      unitPriceMga: c.priceMga ?? 0,
      quantity: c.quantity,
      originSnapshot: c.origin,
    }));

    const result = await createOrder(env, {
      customerName: form.customerName,
      customerPhone: form.customerPhone,
      deliveryAddress: form.deliveryAddress,
      totalMga: cartTotal(cart),
      items,
    });

    if (result.ok) {
      // Clear cart after successful order
      clearCart();
      setCart([]);

      // Navigate to confirmation page
      // Note: we can't use navigate here easily without useNavigate hook
      // We'll redirect via window.location
      window.location.href = `/commande/${result.reference}`;
    } else {
      setError(result.error);
      setSubmitting(false);
    }
  }

  if (!cartHydrated) {
    return <section className="checkout-page" aria-label="Règlement" aria-busy="true"><h1>Passage en caisse</h1><p>Chargement du panier…</p></section>;
  }

  if (cart.length === 0) {
    return (
      <section className="cart-empty" aria-label="Panier vide">
        <p className="eyebrow"><span className="status-dot" /> Panier vide</p>
        <h1>Votre panier est vide</h1>
        <p>Aucun produit n'a été ajouté.</p>
        <Link className="button button-primary" to="/">Continuer vos achats</Link>
      </section>
    );
  }

  return (
    <section className="checkout-page" aria-label="Reglement">
      <header className="cart-header">
        <h1>Passage en caisse</h1>
      </header>

      {error ? (
        <p className="application-error">{error}</p>
      ) : null}

      <form className="checkout-form" onSubmit={handleSubmit} noValidate>
        <div className="form-grid">
          <div className="form-group">
            <label>Nom complet *</label>
            <input
              ref={nameRef}
              type="text"
              name="customerName"
              value={form.customerName}
              onChange={(e) =>
                setForm({ ...form, customerName: e.target.value.trim() })}
              required
              minLength={2}
              autoComplete="name"
            />
          </div>

          <div className="form-group">
            <label>Téléphone / WhatsApp *</label>
            <input
              ref={phoneRef}
              type="tel"
              name="customerPhone"
              value={form.customerPhone}
              onChange={(e) =>
                setForm({ ...form, customerPhone: e.target.value.trim() })}
              required
              minLength={8}
              autoComplete="tel"
            />
          </div>
        </div>

        <div className="form-group">
          <label>Adresse de livraison *</label>
          <textarea
            ref={addressRef}
            name="deliveryAddress"
            value={form.deliveryAddress}
            onChange={(e) =>
              setForm({ ...form, deliveryAddress: e.target.value.trim() })}
            required
            minLength={5}
            rows={3}
            autoComplete="street-address"
          ></textarea>
        </div>

        <div className="form-group">
          <label>Mode de paiement</label>
          <div className="payment-options">
            <label className="payment-option">
              <input
                type="radio"
                name="paymentMethod"
                value="cash_on_delivery"
                checked={form.paymentMethod === "cash_on_delivery"}
                onChange={(e) =>
                  setForm({ ...form, paymentMethod: e.target.value as any })}
              />
              <span>Livraison payable au livreur (COD)</span>
              <span className="sr-only">Livraison payable au livreur (COD)</span>
            </label>

            <label className="payment-option">
              <input
                type="radio"
                name="paymentMethod"
                value="mobile_money"
                checked={form.paymentMethod === "mobile_money"}
                onChange={(e) =>
                  setForm({ ...form, paymentMethod: e.target.value as any })}
              />
              <span>Mobile Money (en préparation)</span>
              <span className="sr-only">Mobile Money (en préparation)</span>
            </label>

            <label className="payment-option">
              <input
                type="radio"
                name="paymentMethod"
                value="bank_transfer"
                checked={form.paymentMethod === "bank_transfer"}
                onChange={(e) =>
                  setForm({ ...form, paymentMethod: e.target.value as any })}
              />
              <span>Virement bancaire (en étude)</span>
              <span className="sr-only">Virement bancaire (en étude)</span>
            </label>
          </div>
        </div>

        {!configured ? (
          <p className="application-note">
            Le règlement n'est pas encore configuré. Le paiement COD (livrable au
            livreur) est disponible ; les autres moyens seront activés après
            validation des prestataires.
          </p>
        ) : null}

        <button
          type="submit"
          className="button button-primary"
          disabled={submitting}
        >
          {submitting ? "Envoi en cours..." : "Confirmer ma commande"}
        </button>
      </form>
    </section>
  );
}
