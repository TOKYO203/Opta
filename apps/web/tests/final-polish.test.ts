import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { normalizeProductSlug } from "../app/lib/product-links.ts";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
const css = read("../app/app.css");

test("mobile search fields do not inherit a desktop flex-basis as height", () => {
  assert.match(css, /\.feed-search input \{ flex: 0 0 auto; width: 100%; \}/);
  assert.match(css, /\.catalogue-search input \{ flex: 0 0 auto; width: 100%; \}/);
  assert.doesNotMatch(css, /flex: 1 1 180px/);
});

test("the home feed count is hidden when no count is available", () => {
  const home = read("../app/routes/home.tsx");
  assert.doesNotMatch(home, /:\s*"—"/);
  assert.match(home, /resultLabel \? \(/);
});

test("the wide navigation collapses before it overflows with session links", () => {
  assert.match(
    css,
    /@media \(max-width: 1024px\) \{\s*\.main-nav \{ display: none; \}\s*\.mobile-menu \{ display: block; \}/,
  );
});

test("the mobile navigation exposes cart, session and role links", () => {
  const header = read("../app/components/site-header.tsx");
  assert.match(header, /<Link to="\/panier" onClick=\{closeMobileMenu\}>/);
  assert.match(header, /aria-label="Menu de navigation"/);
});

test("catalogue cards block out-of-stock additions and explain availability", () => {
  const catalogue = read("../app/routes/catalogue.tsx");
  assert.match(catalogue, /product\.stock_quantity <= 0/);
  assert.match(catalogue, /product\.stock_quantity <= 0 \|\| product\.price_mga === null/);
  assert.match(catalogue, /addingId === product\.id\s*\|\| product\.stock_quantity <= 0\s*\|\| product\.price_mga === null/);
  assert.match(catalogue, /"Indisponible"/);
  assert.match(catalogue, /"Prix à confirmer"/);
  assert.match(catalogue, /product-card-availability/);
  assert.match(catalogue, /aria-pressed=\{activeCategory === "tous"\}/);
  assert.match(catalogue, /aria-pressed=\{activeCategory === category\.id\}/);
});

test("unavailable products expose a clearly disabled action", () => {
  const feed = read("../app/components/feed-product-card.tsx");
  const detail = read("../app/routes/product-detail.tsx");
  assert.match(feed, /!product\.available\s*\?\s*"Indisponible"/);
  assert.match(feed, /product\.price_mga === null\s*\?\s*"Prix à confirmer"/);
  assert.match(detail, /!isAvailable\s*\?\s*"Indisponible"/);
  assert.match(detail, /product\.price_mga === null\s*\?\s*"Prix à confirmer"/);
  assert.match(css, /\.button:disabled \{/);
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
    ["../app/routes/order-tracking.tsx", /<main className="container order-tracking"/],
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
  assert.match(read("../app/components/feed-product-card.tsx"), /slug: product\.slug/);
  assert.match(read("../app/routes/catalogue.tsx"), /slug: product\.slug/);
  assert.equal((detail.match(/slug: product\.slug/g) ?? []).length, 2);
  assert.match(cartPage, /item\.slug \? \([\s\S]*?<Link className="product-card-link"/);
  assert.match(wishlistPage, /item\.slug \? \([\s\S]*?<Link className="product-card-link"/);
  assert.match(cartPage, /aria-label=\{`Retirer \$\{item\.name\} du panier`\}/);
  assert.match(wishlistPage, /aria-label=\{`Retirer \$\{item\.name\} de la wishlist`\}/);
  assert.match(cartPage, /to="\/catalogue">Continuer vos achats/);
  assert.match(css, /\.cart-page \.cart-item-media \.product-card-placeholder \{ font-size: 20px; \}/);
});
