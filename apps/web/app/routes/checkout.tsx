import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  data,
  Link,
  redirect,
  useFetcher,
  useLoaderData,
  useNavigate,
} from "react-router";
import { cloudflareContext } from "../lib/cloudflare-context";
import { resolveAuthUser, sameOrigin } from "../lib/auth";
import { cartTotal, clearCart, getCart, type CartItem } from "../lib/cart";
import {
  CHECKOUT_DISABLED_REASON,
  createAuthenticatedOrder,
  isCheckoutEnabled,
} from "../lib/orders";
import { SiteHeader } from "../components/site-header";
import { SiteFooter } from "../components/site-footer";
import type { Route } from "./+types/checkout";

export function meta({ loaderData }: Route.MetaArgs) {
  const disabled = loaderData?.status === "disabled";
  return [
    {
      title: disabled
        ? "Commande temporairement indisponible — OPTA Madagascar"
        : "Passage en caisse — OPTA Madagascar",
    },
    {
      name: "description",
      content: disabled
        ? "La prise de commande OPTA est en cours de sécurisation."
        : "Finalisez votre commande OPTA avec livraison à Antananarivo.",
    },
    { property: "og:type", content: "website" },
    { property: "og:site_name", content: "OPTA Madagascar" },
  ];
}

function headersWithCookies(cookies: string[]): Headers {
  const headers = new Headers();
  for (const cookie of cookies) headers.append("Set-Cookie", cookie);
  return headers;
}

export async function loader({ context, request }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  if (!isCheckoutEnabled(env)) {
    return data({ status: "disabled" as const, reason: CHECKOUT_DISABLED_REASON });
  }

  const { user, accessToken, setCookieHeaders } = await resolveAuthUser(env, request);
  const headers = headersWithCookies(setCookieHeaders);
  if (!user || !accessToken) {
    return redirect(`/connexion?redirect=${encodeURIComponent("/checkout")}`, { headers });
  }

  return data(
    {
      status: "ready" as const,
      userEmail: user.email,
      displayName: user.userMetadata?.display_name ?? "",
    },
    { headers },
  );
}

function parseCheckoutItems(value: unknown): Array<{ productId: string; quantity: number }> | null {
  if (!Array.isArray(value) || value.length < 1 || value.length > 50) return null;
  const items: Array<{ productId: string; quantity: number }> = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object") return null;
    const candidate = entry as { productId?: unknown; quantity?: unknown };
    if (
      typeof candidate.productId !== "string" ||
      candidate.productId.length > 128 ||
      !Number.isInteger(candidate.quantity) ||
      (candidate.quantity as number) < 1 ||
      (candidate.quantity as number) > 99
    ) {
      return null;
    }
    items.push({
      productId: candidate.productId,
      quantity: candidate.quantity as number,
    });
  }
  return items;
}

export async function action({ context, request }: Route.ActionArgs) {
  if (!sameOrigin(request)) {
    return data({ ok: false as const, error: "Requête refusée." }, { status: 403 });
  }

  const { env } = context.get(cloudflareContext);
  if (!isCheckoutEnabled(env)) {
    return data(
      { ok: false as const, error: CHECKOUT_DISABLED_REASON },
      { status: 503 },
    );
  }

  const { user, accessToken, setCookieHeaders } = await resolveAuthUser(env, request);
  const headers = headersWithCookies(setCookieHeaders);
  if (!user || !accessToken) {
    return data(
      { ok: false as const, error: "Votre session a expiré. Reconnectez-vous pour confirmer la commande." },
      { status: 401, headers },
    );
  }

  const formData = await request.formData();
  const textField = (name: string): string => {
    const value = formData.get(name);
    return typeof value === "string" ? value.trim() : "";
  };

  let rawItems: unknown;
  const itemsText = textField("items");
  if (!itemsText || itemsText.length > 20000) {
    return data(
      { ok: false as const, error: "Le panier contient des données invalides." },
      { status: 400, headers },
    );
  }
  try {
    rawItems = JSON.parse(itemsText);
  } catch {
    return data(
      { ok: false as const, error: "Le panier contient des données invalides." },
      { status: 400, headers },
    );
  }
  const items = parseCheckoutItems(rawItems);
  if (!items) {
    return data(
      { ok: false as const, error: "Le panier contient des données invalides." },
      { status: 400, headers },
    );
  }

  const result = await createAuthenticatedOrder(env, {
    accessToken,
    idempotencyKey: textField("idempotencyKey"),
    customerName: textField("customerName"),
    customerPhone: textField("customerPhone"),
    deliveryAddress: textField("deliveryAddress"),
    pilotZone: "Antananarivo",
    items,
  });

  return data(result, { status: result.ok ? 200 : 400, headers });
}

function CheckoutShell({ children }: { children: ReactNode }) {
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

export default function CheckoutPage() {
  const loaderData = useLoaderData<typeof loader>();
  const fetcher = useFetcher<typeof action>();
  const navigate = useNavigate();
  const [cart, setCart] = useState<CartItem[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState("");
  const completed = useRef(false);

  useEffect(() => {
    setCart(getCart());
    setHydrated(true);
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      setIdempotencyKey(crypto.randomUUID());
    }
  }, []);

  useEffect(() => {
    const result = fetcher.data;
    if (!result?.ok || completed.current) return;
    completed.current = true;
    clearCart();
    navigate(`/commande/${encodeURIComponent(result.reference)}`, { replace: true });
  }, [fetcher.data, navigate]);

  if (loaderData.status === "disabled") {
    return (
      <CheckoutShell>
        <section className="checkout-page">
          <header className="checkout-header">
            <p className="eyebrow"><span className="status-dot" /> Commande</p>
            <h1>Commande temporairement indisponible</h1>
          </header>
          <p className="application-note" role="status">
            {loaderData.reason}
          </p>
          <p>
            Aucun paiement n'est demandé et aucune commande ne sera enregistrée
            depuis cette page. Votre panier reste enregistré sur cet appareil.
          </p>
          <div className="cart-actions">
            <Link className="button button-primary" to="/panier">Retour au panier</Link>
            <Link className="button button-light" to="/catalogue">Continuer le catalogue</Link>
          </div>
        </section>
      </CheckoutShell>
    );
  }

  if (!hydrated) {
    return (
      <CheckoutShell>
        <section className="cart-page" aria-busy="true" aria-label="Chargement du panier">
          <h1>Passage en caisse</h1>
          <p>Chargement du panier…</p>
        </section>
      </CheckoutShell>
    );
  }

  if (cart.length === 0) {
    return (
      <CheckoutShell>
        <section className="cart-page">
          <section className="cart-empty" aria-label="Panier vide">
            <p className="eyebrow"><span className="status-dot" /> Panier vide</p>
            <h1>Votre panier est vide</h1>
            <p>Aucun produit n'est prêt à être commandé. Parcourez le catalogue pour ajouter des articles.</p>
            <Link className="button button-primary" to="/">Continuer vos achats</Link>
          </section>
        </section>
      </CheckoutShell>
    );
  }

  const total = cartTotal(cart);
  const itemsJson = JSON.stringify(
    cart.map((item) => ({ productId: item.productId, quantity: item.quantity })),
  );
  const hasUnknownPrice = cart.some((item) => item.priceMga === null);
  const submitting = fetcher.state !== "idle";
  const error = fetcher.data && !fetcher.data.ok ? fetcher.data.error : null;

  return (
    <CheckoutShell>
      <section className="checkout-page" aria-label="Passage en caisse">
        <header className="checkout-header">
          <p className="eyebrow"><span className="status-dot" /> Commande</p>
          <h1>Passage en caisse</h1>
          <p className="lead">
            Vérifiez votre sélection et indiquez où livrer. Le montant final est
            recalculé par le serveur à partir des prix et du stock de la base.
          </p>
          <p className="checkout-account">
            Connecté en tant que <strong>{loaderData.userEmail}</strong>.
            {" "}
            <Link className="text-link" to="/historique-commandes">Mes commandes</Link>
          </p>
        </header>

        {error ? (
          <p className="application-error" role="alert">{error}</p>
        ) : null}

        <fetcher.Form className="checkout-form" method="post">
          <section className="checkout-summary" aria-labelledby="checkout-summary-title">
            <div className="checkout-summary-heading">
              <h2 id="checkout-summary-title">Résumé de commande</h2>
              <Link className="text-link" to="/panier">Modifier le panier</Link>
            </div>
            <ul className="checkout-lines">
              {cart.map((item) => (
                <li key={item.productId}>
                  <span>
                    <strong>{item.name}</strong>
                    <small>Quantité : {item.quantity}</small>
                  </span>
                  <span>{formatPrice(lineTotal(item))}</span>
                </li>
              ))}
            </ul>
            <div className="checkout-total">
              <span>Total estimé</span>
              <strong>{formatPrice(total)}</strong>
            </div>
            <p className="checkout-disclaimer">
              Le montant final, les prix et la disponibilité sont recalculés
              côté serveur au moment de la validation.
            </p>
          </section>

          <fieldset className="checkout-fields">
            <legend>Informations de livraison</legend>
            <div className="form-grid">
              <div className="form-group">
                <label htmlFor="checkout-name">Nom complet *</label>
                <input
                  id="checkout-name"
                  name="customerName"
                  type="text"
                  defaultValue={loaderData.displayName}
                  required
                  minLength={2}
                  maxLength={120}
                  autoComplete="name"
                />
              </div>
              <div className="form-group">
                <label htmlFor="checkout-phone">Téléphone / WhatsApp *</label>
                <input
                  id="checkout-phone"
                  name="customerPhone"
                  type="tel"
                  required
                  minLength={6}
                  maxLength={30}
                  autoComplete="tel"
                  placeholder="+261 34 00 000 00"
                />
              </div>
            </div>
            <div className="form-group">
              <label htmlFor="checkout-address">Adresse de livraison *</label>
              <textarea
                id="checkout-address"
                name="deliveryAddress"
                required
                minLength={5}
                maxLength={500}
                rows={3}
                autoComplete="street-address"
                placeholder="Quartier, rue, repère utile pour le livreur"
              ></textarea>
            </div>
            <p className="checkout-zone">
              Zone de livraison : <strong>Antananarivo</strong> (zone pilote).
            </p>
          </fieldset>

          <div className="checkout-payment-note">
            <strong>Paiement à la livraison (COD).</strong> Aucun paiement en ligne
            n'est demandé. Le livreur encaisse le montant confirmé par le serveur.
          </div>

          {hasUnknownPrice ? (
            <p className="application-note" role="status">
              Un article de votre panier n'a pas de prix confirmé. Retournez au
              panier pour le retirer avant de valider la commande.
            </p>
          ) : null}

          <input type="hidden" name="items" value={itemsJson} />
          <input type="hidden" name="idempotencyKey" value={idempotencyKey} />

          <button
            type="submit"
            className="button button-primary"
            disabled={submitting || hasUnknownPrice || !idempotencyKey}
          >
            {submitting ? "Validation de la commande…" : "Confirmer la commande"}
          </button>
        </fetcher.Form>
      </section>
    </CheckoutShell>
  );
}
