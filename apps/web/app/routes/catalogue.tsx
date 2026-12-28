import { Link, useLoaderData, useSearchParams } from "react-router";
import { useState } from "react";
import { cloudflareContext } from "../lib/cloudflare-context";
import { loadCatalogue } from "../lib/supabase";
import { SiteHeader } from "../components/site-header";
import { SiteFooter } from "../components/site-footer";
import { addToCart } from "../lib/cart";
import type { Route } from "./+types/catalogue";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Catalogue — OPTA Madagascar" },
    {
      name: "description",
      content: "Consultez les produits OPTA publiés et les collections en préparation.",
    },
    { property: "og:type", content: "website" },
    { property: "og:site_name", content: "OPTA Madagascar" },
    { property: "og:title", content: "Catalogue — OPTA Madagascar" },
    {
      property: "og:description",
      content: "Les produits OPTA sont publiés après vérification. Le catalogue évolue au fil des sélections.",
    },
    { name: "twitter:card", content: "summary" },
  ];
}

export async function loader({ context }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  return loadCatalogue(env);
}

function formatPrice(price: number | null, currency: string): string {
  if (price === null) return "Prix à confirmer";
  try {
    return new Intl.NumberFormat("fr-FR").format(price) + " " + currency;
  } catch {
    return `${price} ${currency}`;
  }
}

const originLabels: Record<string, string> = {
  made_in_madagascar: "Fabriqué à Madagascar",
  transformed_in_madagascar: "Transformé à Madagascar",
  imported: "Importé",
  to_confirm: "Origine à confirmer",
};

export default function Catalogue() {
  const { categories, products, configured, error } = useLoaderData<typeof loader>();
  const [searchParams, setSearchParams] = useSearchParams();
  const query = (searchParams.get("q") ?? "").trim().toLowerCase();
  const activeCategory = searchParams.get("categorie") ?? "tous";

  const [addingId, setAddingId] = useState<string | null>(null);

  function handleAddToCart(product: any) {
    if (product.stock_quantity <= 0 || product.price_mga === null) return;
    setAddingId(product.id);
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
    setTimeout(() => setAddingId(null), 1500);
  }

  const filteredProducts = products.filter((product) => {
    const matchesCategory =
      activeCategory === "tous" || product.category_id === activeCategory;
    const haystack = `${product.name} ${product.short_description ?? ""}`.toLowerCase();
    const matchesQuery = query === "" || haystack.includes(query);
    return matchesCategory && matchesQuery;
  });

  function updateParam(key: string, value: string) {
    const next = new URLSearchParams(searchParams);
    if (value === "" || value === "tous") {
      next.delete(key);
    } else {
      next.set(key, value);
    }
    setSearchParams(next);
  }

  return (
    <>
      <SiteHeader cta={{ to: "/", label: "Accueil" }} />

      <main className="container catalogue-page" id="main-content" tabIndex={-1}>
        <p className="eyebrow"><span className="status-dot" /> Catalogue OPTA</p>
        <h1>Des choix utiles.<br /><em>Pas de fausses promesses.</em></h1>
        <p className="lead">
          Les produits OPTA sont publiés après vérification. Consultez les
          références disponibles, leur origine et leur prix en ariary.
        </p>

        <section className="catalogue-toolbar" aria-label="Recherche et filtres">
          <form className="catalogue-search" method="get" action="/catalogue" role="search">
            <label className="sr-only" htmlFor="catalogue-q">Rechercher un produit</label>
            <input
              id="catalogue-q"
              name="q"
              type="search"
              placeholder="Rechercher un produit ou un kit"
              defaultValue={searchParams.get("q") ?? ""}
            />
            <button className="button button-primary" type="submit">Rechercher</button>
          </form>

          <div className="catalogue-filters" role="group" aria-label="Filtrer par catégorie">
            <button
              type="button"
              className={activeCategory === "tous" ? "filter-chip is-active" : "filter-chip"}
              aria-pressed={activeCategory === "tous"}
              onClick={() => updateParam("categorie", "tous")}
            >
              Tous
            </button>
            {categories.map((category) => (
              <button
                type="button"
                key={category.id}
                className={activeCategory === category.id ? "filter-chip is-active" : "filter-chip"}
                aria-pressed={activeCategory === category.id}
                onClick={() => updateParam("categorie", category.id)}
              >
                {category.name}
              </button>
            ))}
          </div>
        </section>

        {error ? (
          <section className="catalogue-status-panel" role="alert" aria-live="polite" aria-label="Catalogue indisponible">
            <div>
              <span className="catalogue-status-label">Service indisponible</span>
              <strong>Le catalogue ne peut pas être chargé</strong>
              <p>
                Les produits ne peuvent pas être vérifiés pour le moment. Cette
                erreur ne signifie pas que le catalogue est vide.
              </p>
              <Link className="button button-light" to="/catalogue">Réessayer</Link>
            </div>
          </section>
        ) : filteredProducts.length > 0 ? (
          <section className="product-grid" aria-labelledby="products-title">
            <div className="catalogue-section-heading">
              <p className="section-kicker">Produits publiés</p>
              <h2 id="products-title">{filteredProducts.length} référence{filteredProducts.length > 1 ? "s" : ""}</h2>
            </div>
            <div className="product-card-grid">
              {filteredProducts.map((product) => (
                <article className="product-card" key={product.id}>
                  <div className="product-card-media" aria-hidden="true">
                    {product.cover_image_url ? (
                      <img src={product.cover_image_url} alt="" loading="lazy" />
                    ) : (
                      <span className="product-card-placeholder">OPTA</span>
                    )}
                  </div>
                  <div className="product-card-body">
                    <p className="product-card-origin">{originLabels[product.origin] ?? product.origin}</p>
                    <h3>
                      <Link className="product-card-link" to={`/catalogue/${product.slug}`}>
                        {product.name}
                      </Link>
                    </h3>
                    {product.short_description ? <p>{product.short_description}</p> : null}
                    <p
                      className={`product-card-availability${
                        product.stock_quantity > 0 ? " is-available" : " is-unavailable"
                      }`}
                    >
                      {product.stock_quantity > 0 ? "En stock" : "Rupture de stock"}
                    </p>
                    <div className="product-card-footer">
                      <div className="product-card-price">
                        {product.compare_at_price_mga !== null
                        && product.discount_percent > 0
                        && product.compare_at_price_mga > (product.price_mga ?? 0) ? (
                          <s className="product-card-old-price">
                            {formatPrice(product.compare_at_price_mga, product.currency)}
                          </s>
                        ) : null}
                        <strong>{formatPrice(product.price_mga, product.currency)}</strong>
                      </div>
                      <span className="product-card-type">{product.product_type === "kit" ? "Kit" : "Article"}</span>
                    </div>
                    <button
                      type="button"
                      className="button button-primary product-card-add"
                      onClick={() => handleAddToCart(product)}
                      disabled={
                        addingId === product.id
                        || product.stock_quantity <= 0
                        || product.price_mga === null
                      }
                    >
                      {addingId === product.id
                        ? "Ajouté ✓"
                        : product.stock_quantity <= 0
                          ? "Indisponible"
                          : product.price_mga === null
                            ? "Prix à confirmer"
                            : "Ajouter au panier"}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>
        ) : (
          <section className="catalogue-status-panel" aria-label="État du catalogue">
            <div>
              <span className="catalogue-status-label">État actuel</span>
              <strong>Aucun produit publié</strong>
              <p>Le catalogue est en cours de constitution.</p>
            </div>
            <div className="catalogue-order-state">
              <span className="status-dot" />
              <span>Les commandes ne sont pas encore ouvertes.</span>
            </div>
          </section>
        )}

        {!configured ? (
          <p className="application-note">
            Le catalogue public n'est pas encore relié à la base de données.
            Les références seront affichées lorsqu'elles auront été vérifiées.
          </p>
        ) : null}

        <section className="catalogue-section" aria-labelledby="collections-title">
          <div className="catalogue-section-heading">
            <p className="section-kicker">Les premières sélections</p>
            <h2 id="collections-title">Trois univers à explorer</h2>
          </div>
          <div className="catalogue-grid">
            {[
              { number: "01", title: "Rentrée scolaire", description: "Des fournitures utiles, pensées pour faciliter la préparation de la rentrée." },
              { number: "02", title: "Études de santé", description: "Des essentiels pour les étudiants en médecine et les filières paramédicales." },
              { number: "03", title: "Vie quotidienne", description: "Une sélection d'articles pratiques choisis pour leur utilité." },
            ].map((item) => (
              <article className="catalogue-card" key={item.number}>
                <span className="catalogue-number">{item.number}</span>
                <div>
                  <p className="catalogue-status">Sélection en préparation</p>
                  <h3>{item.title}</h3>
                  <p>{item.description}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="catalogue-promise" id="transparence">
          <p className="section-kicker">Informations produit</p>
          <h2>La transparence avant la mise en vente</h2>
          <ul>
            <li>Prix clairement affiché en ariary (MGA)</li>
            <li>Disponibilité et quantité réellement proposées</li>
            <li>Origine renseignée, ou explicitement indiquée comme à confirmer</li>
            <li>Composition détaillée pour chaque kit</li>
          </ul>
        </section>

        <section className="catalogue-faq" aria-labelledby="catalogue-faq-title">
          <p className="section-kicker">Questions fréquentes</p>
          <h2 id="catalogue-faq-title">Avant l'ouverture du catalogue</h2>
          <details>
            <summary>Pourquoi aucun produit n'est-il affiché ?</summary>
            <p>Les références, les prix et les quantités doivent être validés avant publication. Nous préférons un catalogue incomplet mais exact à des annonces non vérifiées.</p>
          </details>
          <details>
            <summary>Comment l'origine des produits sera-t-elle indiquée ?</summary>
            <p>Chaque fiche précisera l'origine connue : fabriqué à Madagascar, transformé à Madagascar, importé ou origine à confirmer. Elle ne sera pas déduite du lieu de vente.</p>
          </details>
          <details>
            <summary>Puis-je déjà passer une commande ?</summary>
            <p>Non. Les commandes ne sont pas ouvertes à ce stade. Cette page sera actualisée lorsque des produits et leurs conditions de vente auront été validés.</p>
          </details>
        </section>

        <Link className="button button-primary" to="/">Retour à l'accueil</Link>
      </main>

      <SiteFooter />
    </>
  );
}
