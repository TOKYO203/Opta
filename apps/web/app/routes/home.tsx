import { Form, Link, useLoaderData } from "react-router";
import { cloudflareContext } from "../lib/cloudflare-context";
import { loadMarketplaceHome } from "../lib/supabase";
import type { HomeFeedProduct } from "../lib/supabase";
import { ProductCard } from "../components/product-card";
import { DemoNotice } from "../components/demo-notice";
import { SiteHeader } from "../components/site-header";
import { SiteFooter } from "../components/site-footer";
import type { Route } from "./+types/home";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "OPTA — Marketplace à Madagascar" },
    {
      name: "description",
      content:
        "OPTA, la marketplace malgache : électronique, informatique, maison, mode et plus, avec des prix en ariary et des fiches détaillées.",
    },
    { property: "og:type", content: "website" },
    { property: "og:site_name", content: "OPTA Madagascar" },
    { property: "og:title", content: "OPTA — Marketplace à Madagascar" },
    {
      property: "og:description",
      content: "Des produits utiles, des prix clairs et une sélection à parcourir.",
    },
    { name: "twitter:card", content: "summary" },
  ];
}

export async function loader({ context }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  return loadMarketplaceHome(env);
}

function categoryImage(products: HomeFeedProduct[]): Map<string, string> {
  const images = new Map<string, string>();
  for (const product of products) {
    if (product.category_id && product.cover_image_url && !images.has(product.category_id)) {
      images.set(product.category_id, product.cover_image_url);
    }
  }
  return images;
}

export default function Home() {
  const home = useLoaderData<typeof loader>();
  const categories = home.categories.filter((category) => category.is_active);
  const categoryById = new Map(categories.map((category) => [category.id, category]));
  const allProducts = [
    ...home.newArrivals,
    ...home.featured,
    ...home.promotions,
    ...home.catalogue,
  ];
  const images = categoryImage(allProducts);
  const hasProducts = allProducts.length > 0;

  return (
    <>
      <SiteHeader />
      <main className="mkt-page" id="main-content" tabIndex={-1}>
        <section className="mkt-home-intro" aria-labelledby="home-title">
          <div className="container mkt-home-intro-inner">
            <div>
              <p className="mkt-eyebrow">Marketplace malgache</p>
              <h1 id="home-title">Des produits utiles,<br />au juste prix.</h1>
              <p className="mkt-home-intro-copy">
                Électronique, maison, mode et plus : trouvez rapidement ce qu&apos;il vous faut.
              </p>
            </div>
            <Form className="mkt-home-search" method="get" action="/catalogue" role="search">
              <label className="sr-only" htmlFor="home-search">Rechercher un produit</label>
              <input
                id="home-search"
                name="q"
                type="search"
                placeholder="Que cherchez-vous ?"
                maxLength={100}
              />
              <button type="submit">Rechercher</button>
            </Form>
          </div>
        </section>

        <div className="container mkt-home-content">
          {home.error ? (
            <section className="mkt-panel mkt-error-panel" role="alert">
              <strong>Le catalogue est momentanément indisponible.</strong>
              <p>Les produits ne peuvent pas être vérifiés pour le moment. Réessayez dans quelques instants.</p>
              <a className="mkt-button" href="/">Réessayer</a>
            </section>
          ) : null}

          {!home.configured ? (
            <section className="mkt-panel">
              <strong>Le catalogue n&apos;est pas encore relié.</strong>
              <p>Les produits publiés apparaîtront ici dès que la boutique sera connectée.</p>
            </section>
          ) : null}

          {home.configured && !home.error && home.hasDemoProducts ? <DemoNotice /> : null}

          {hasProducts ? (
            <>
              {home.newArrivals.length > 0 ? (
                <section className="mkt-home-section" aria-labelledby="new-arrivals-title">
                  <header className="mkt-section-heading">
                    <div>
                      <p className="mkt-section-kicker">Publications récentes</p>
                      <h2 id="new-arrivals-title">Nouveautés</h2>
                    </div>
                    <Link className="mkt-section-link" to="/catalogue">Voir tout <span aria-hidden="true">→</span></Link>
                  </header>
                  <div className="mkt-product-grid">
                    {home.newArrivals.map((product, index) => (
                      <ProductCard
                        key={product.id}
                        product={product}
                        categoryName={product.category_id ? categoryById.get(product.category_id)?.name : undefined}
                        priority={index < 5}
                      />
                    ))}
                  </div>
                </section>
              ) : null}

              {home.featured.length > 0 ? (
                <section className="mkt-home-section" aria-labelledby="featured-title">
                  <header className="mkt-section-heading">
                    <div>
                      <p className="mkt-section-kicker">Sélection OPTA</p>
                      <h2 id="featured-title">Produits mis en avant</h2>
                    </div>
                    <Link className="mkt-section-link" to="/catalogue">Explorer <span aria-hidden="true">→</span></Link>
                  </header>
                  <div className="mkt-product-grid">
                    {home.featured.map((product) => (
                      <ProductCard
                        key={product.id}
                        product={product}
                        categoryName={product.category_id ? categoryById.get(product.category_id)?.name : undefined}
                      />
                    ))}
                  </div>
                </section>
              ) : null}

              {categories.length > 0 ? (
                <section className="mkt-home-section" aria-labelledby="categories-title">
                  <header className="mkt-section-heading">
                    <div>
                      <p className="mkt-section-kicker">Parcourir par univers</p>
                      <h2 id="categories-title">Catégories</h2>
                    </div>
                    <Link className="mkt-section-link" to="/catalogue">Tout le catalogue <span aria-hidden="true">→</span></Link>
                  </header>
                  <div className="mkt-category-grid">
                    {categories.map((category) => (
                      <Link
                        className="mkt-category-tile"
                        key={category.id}
                        to={`/catalogue?categorie=${encodeURIComponent(category.slug)}`}
                      >
                        {images.get(category.id) ? (
                          <img src={images.get(category.id)} alt="" loading="lazy" decoding="async" />
                        ) : (
                          <span className="mkt-category-placeholder" aria-hidden="true">
                            {category.name.slice(0, 2).toUpperCase()}
                          </span>
                        )}
                        <span className="mkt-category-tile-label">{category.name}</span>
                      </Link>
                    ))}
                  </div>
                </section>
              ) : null}

              {home.promotions.length > 0 ? (
                <section className="mkt-home-section" aria-labelledby="promotions-title">
                  <header className="mkt-section-heading">
                    <div>
                      <p className="mkt-section-kicker">Bons plans</p>
                      <h2 id="promotions-title">Offres du moment</h2>
                    </div>
                    <Link className="mkt-section-link" to="/catalogue">Voir les offres <span aria-hidden="true">→</span></Link>
                  </header>
                  <div className="mkt-product-grid">
                    {home.promotions.map((product) => (
                      <ProductCard
                        key={product.id}
                        product={product}
                        categoryName={product.category_id ? categoryById.get(product.category_id)?.name : undefined}
                      />
                    ))}
                  </div>
                </section>
              ) : null}

              {home.catalogue.length > 0 ? (
                <section className="mkt-home-section" aria-labelledby="catalogue-title">
                  <header className="mkt-section-heading">
                    <div>
                      <p className="mkt-section-kicker">À découvrir</p>
                      <h2 id="catalogue-title">Tout le catalogue</h2>
                    </div>
                    <Link className="mkt-section-link" to="/catalogue">Voir tout le catalogue <span aria-hidden="true">→</span></Link>
                  </header>
                  <div className="mkt-product-grid">
                    {home.catalogue.map((product) => (
                      <ProductCard
                        key={product.id}
                        product={product}
                        categoryName={product.category_id ? categoryById.get(product.category_id)?.name : undefined}
                      />
                    ))}
                  </div>
                  <div className="mkt-home-more">
                    <Link className="mkt-button" to="/catalogue">Parcourir tout le catalogue</Link>
                  </div>
                </section>
              ) : null}
            </>
          ) : home.configured && !home.error ? (
            <section className="mkt-panel mkt-empty-panel">
              <span className="mkt-empty-mark" aria-hidden="true">∅</span>
              <strong>Le catalogue est en préparation.</strong>
              <p>Les premiers produits publiés apparaîtront ici automatiquement.</p>
            </section>
          ) : null}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
