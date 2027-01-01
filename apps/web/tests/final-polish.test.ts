import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { normalizeProductSlug } from "../app/lib/product-links.ts";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
const css = read("../app/app.css");
const marketCss = read("../app/marketplace.css");

test("mobile search fields do not inherit a desktop flex-basis as height", () => {
  assert.match(css, /\.feed-search input \{ flex: 0 0 auto; width: 100%; \}/);
  assert.match(css, /\.catalogue-search input \{ flex: 0 0 auto; width: 100%; \}/);
  assert.doesNotMatch(css, /flex: 1 1 180px/);
});

test("the marketplace homepage exposes product sections and product cards", () => {
  const home = read("../app/routes/home.tsx");
  assert.match(home, /Nouveautés/);
  assert.match(home, /Produits mis en avant/);
  assert.match(home, /Tout le catalogue/);
  assert.match(home, /<ProductCard/);
  assert.match(home, /<DemoNotice/);
  assert.doesNotMatch(home, /:\s*"—"/);
  assert.doesNotMatch(home, /resultLabel/);
});

test("the wide navigation collapses before it overflows with session links", () => {
  assert.match(marketCss, /@media \(max-width: 900px\)/);
  assert.match(marketCss, /\.mkt-category-nav[\s\S]{0,80}display: none;/);
  assert.match(marketCss, /\.mkt-mobile-menu/);
});

test("the mobile navigation exposes cart, session and role links", () => {
  const header = read("../app/components/site-header.tsx");
  assert.match(header, /to="\/panier"/);
  assert.match(header, /aria-label="Menu de navigation"/);
  assert.match(header, /mkt-mobile-nav/);
});

test("catalogue cards block out-of-stock additions and explain availability", () => {
  const productCard = read("../app/components/product-card.tsx");
  const catalogue = read("../app/routes/catalogue.tsx");
  assert.match(productCard, /available/);
  assert.match(productCard, /canAddToCart/);
  assert.match(productCard, /"Indisponible"/);
  assert.match(productCard, /"Prix à confirmer"/);
  assert.match(productCard, /mkt-product-add/);
  assert.match(productCard, /mkt-badge-demo/);
  assert.match(catalogue, /mkt-filter-group/);
  assert.match(catalogue, /name="categorie"/);
});

test("unavailable products expose a clearly disabled action", () => {
  const feed = read("../app/components/product-card.tsx");
  const detail = read("../app/routes/product-detail.tsx");
  assert.match(feed, /!available\s*\?\s*"Indisponible"/);
  assert.match(feed, /product\.price_mga === null\s*\?\s*"Prix à confirmer"/);
  assert.match(detail, /!isAvailable\s*\?\s*"Indisponible"/);
  assert.match(detail, /product\.price_mga === null\s*\?\s*"Prix à confirmer"/);
  assert.match(css, /\.button:disabled \{/);
  assert.match(marketCss, /\.mkt-product-add:disabled \{/);
});

test("the catalogue no longer duplicates the header cart count", () => {
  const catalogue = read("../app/routes/catalogue.tsx");
  assert.doesNotMatch(catalogue, /cart-indicator/);
  assert.doesNotMatch(css, /\.cart-indicator/);
});

test("wishlist, account and tracking pages use the shared site chrome", () => {
  for (const [file, wrapper] of [
    ["../app/routes/wishlist.tsx", /<main className="container wishlist-page"/],
    ["../app/routes/account.tsx", /<main className="account-page"/],
    ["../app/routes/order-tracking.tsx", /<main className="container order-tracking delivery-customer-page"/],
  ] as const) {
    const page = read(file);
    assert.match(page, /<SiteHeader \/>/);
    assert.match(page, /<SiteFooter \/>/);
    assert.match(page, wrapper);
  }
  assert.match(css, /\.wishlist-page \{/);
  assert.match(css, /\.button-danger \{/);
});

test("auth fields are programmatically labelled and errors are announced", () => {
  const login = read("../app/routes/login.tsx");
  const register = read("../app/routes/register.tsx");
  assert.match(login, /<label htmlFor="login-email">/);
  assert.match(login, /id="login-email"/);
  assert.match(login, /<label htmlFor="login-password">/);
  assert.match(login, /id="login-password"/);
  assert.match(register, /<label htmlFor="register-name">/);
  assert.match(register, /id="register-name"/);
  assert.match(register, /<label htmlFor="register-email">/);
  assert.match(register, /id="register-email"/);
  assert.match(register, /<label htmlFor="register-password">/);
  assert.match(register, /id="register-password"/);
  assert.match(login, /application-error" role="alert"/);
  assert.match(register, /application-error" role="alert"/);
});

test("application consent text wraps as one labelled control", () => {
  for (const file of [
    "../app/routes/seller-application.tsx",
    "../app/routes/courier-application.tsx",
  ]) {
    const page = read(file);
    assert.match(page, /<label>[\s\S]*?<input type="checkbox" name="consent" required \/>[\s\S]*?<span>[\s\S]*?Lire la notice de confidentialité/);
    assert.match(page, /application-inactive/);
  }
  assert.match(css, /\.application-consent label > span \{ flex: 1; min-width: 0; \}/);
  assert.match(css, /\.application-inactive \{/);
});

test("the old unused home-page hero CSS is removed", () => {
  assert.doesNotMatch(css, /\.hero-visual\b/);
  assert.doesNotMatch(css, /\.hero-search\b/);
  assert.doesNotMatch(css, /\.collection-grid\b/);
});

test("product slugs used in local links are validated", () => {
  assert.equal(normalizeProductSlug(" Kit-Scolaire "), "kit-scolaire");
  assert.equal(normalizeProductSlug("trousse-raphia"), "trousse-raphia");
  assert.equal(normalizeProductSlug("../admin"), null);
  assert.equal(normalizeProductSlug("kit--scolaire"), null);
  assert.equal(normalizeProductSlug("a".repeat(121)), null);
  assert.equal(normalizeProductSlug(42), null);
});

test("cart and wishlist entries keep a safe link to the product", () => {
  const cartLib = read("../app/lib/cart.ts");
  const wishlistLib = read("../app/lib/wishlist.ts");
  const cartPage = read("../app/routes/cart.tsx");
  const wishlistPage = read("../app/routes/wishlist.tsx");
  const detail = read("../app/routes/product-detail.tsx");
  assert.match(cartLib, /slug: normalizeProductSlug\(item\.slug\)/);
  assert.match(wishlistLib, /slug: normalizeProductSlug\(item\.slug\)/);
  assert.match(read("../app/components/product-card.tsx"), /slug: product\.slug/);
  assert.equal((detail.match(/slug: product\.slug/g) ?? []).length, 2);
  assert.match(cartPage, /item\.slug \? \([\s\S]*?<Link className="product-card-link"/);
  assert.match(wishlistPage, /item\.slug \? \([\s\S]*?<Link className="product-card-link"/);
  assert.match(cartPage, /aria-label=\{`Retirer \$\{item\.name\} du panier`\}/);
  assert.match(wishlistPage, /aria-label=\{`Retirer \$\{item\.name\} de la wishlist`\}/);
  assert.match(cartPage, /to="\/catalogue">Continuer vos achats/);
  assert.match(css, /\.cart-page \.cart-item-media \.product-card-placeholder \{ font-size: 20px; \}/);
});

test("admin product management distinguishes demo products and supports guarded bulk cleanup", () => {
  const products = read("../app/routes/admin/products.tsx");
  const edit = read("../app/routes/admin/product-edit.tsx");
  assert.match(products, /name="nature"/);
  assert.match(products, /admin_delete_demo_products/);
  assert.match(products, /name="confirm"/);
  assert.match(products, /mkt-badge-demo|admin-badge-demo/);
  assert.match(edit, /admin_set_product_flags/);
  assert.match(edit, /name="is_demo"/);
  assert.match(edit, /name="is_featured"/);
});

test("delivery live tracking stays owner-scoped and lifecycle-bound", () => {
  const courier = read("../app/routes/courier-dashboard.tsx");
  const courierShare = read("../app/components/courier-live-position.tsx");
  const customerShare = read("../app/components/customer-live-position.tsx");
  const api = read("../app/routes/delivery-position-api.tsx");
  const migration = read("../../../supabase/migrations/20270101093000_delivery_live_positions.sql");
  const routes = read("../app/routes.ts");

  assert.match(routes, /api\/delivery-position\/:orderId/);
  assert.match(courier, /intent === "position"/);
  assert.match(courier, /mission\.mission_status === "in_transit"/);
  assert.match(courierShare, /watchPosition/);
  assert.match(courierShare, /clearWatch/);
  assert.match(courierShare, /missionId/);
  assert.match(customerShare, /CustomerLivePosition/);
  assert.match(customerShare, /leaflet/);
  assert.match(customerShare, /10000/);
  assert.match(api, /customer_get_order_position/);
  assert.match(migration, /courier_update_mission_position/);
  assert.match(migration, /customer_get_order_position/);
  assert.match(migration, /Mission is not in transit/);
  assert.match(migration, /delete from public\.delivery_positions/);
  assert.doesNotMatch(migration, /grant select on table public\.delivery_positions/);
  assert.doesNotMatch(migration, /service_role/i);
});
