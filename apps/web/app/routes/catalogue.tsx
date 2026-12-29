import { Form, Link, useLoaderData } from "react-router";
import { cloudflareContext } from "../lib/cloudflare-context";
import { loadCataloguePage } from "../lib/supabase";
import type { CataloguePageResult, CatalogueSort, CatalogueStockFilter } from "../lib/supabase";
import { SiteHeader } from "../components/site-header";
import { SiteFooter } from "../components/site-footer";
import { ProductCard } from "../components/product-card";
import { DemoNotice } from "../components/demo-notice";
import type { Route } from "./+types/catalogue";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Catalogue — OPTA Madagascar" },
    {
      name: "description",
      content: "Parcourez le catalogue OPTA : électronique, informatique, maison, mode et plus.",
    },
    { property: "og:type", content: "website" },
    { property: "og:site_name", content: "OPTA Madagascar" },
    { property: "og:title", content: "Catalogue — OPTA Madagascar" },
    {
      property: "og:description",
      content: "Tous les produits OPTA, avec prix en ariary, disponibilité et catégories.",
    },
    { name: "twitter:card", content: "summary" },
  ];
}

function parsePrice(raw: string | null): number | null {
  if (!raw || !/^\d+$/.test(raw)) return null;
  const value = Number(raw);
  return Number.isSafeInteger(value) ? value : null;
}

export async function loader({ context, request }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  const url = new URL(request.url);
  const stockRaw = url.searchParams.get("dispo");
  const sortRaw = url.searchParams.get("tri");
  const pageRaw = Number.parseInt(url.searchParams.get("page") ?? "1", 10);

  return loadCataloguePage(env, {
    search: (url.searchParams.get("q") ?? "").trim().slice(0, 100),
    categorySlug: (url.searchParams.get("categorie") ?? "").trim(),
    minPrice: parsePrice(url.searchParams.get("min")),
    maxPrice: parsePrice(url.searchParams.get("max")),
    stock: stockRaw === "in" || stockRaw === "out" ? stockRaw : "all",
    sort:
      sortRaw === "price-asc" || sortRaw === "price-desc" || sortRaw === "name"
        ? sortRaw
        : "recent",
    page: Number.isFinite(pageRaw) && pageRaw > 0 ? Math.min(pageRaw, 1000) : 1,
  });
}

const SORT_OPTIONS: Array<{ value: CatalogueSort; label: string }> = [
  { value: "recent", label: "Nouveautés" },
  { value: "price-asc", label: "Prix croissant" },
  { value: "price-desc", label: "Prix décroissant" },
  { value: "name", label: "Nom (A–Z)" },
];

const STOCK_OPTIONS: Array<{ value: CatalogueStockFilter; label: string }> = [
  { value: "all", label: "Toutes disponibilités" },
  { value: "in", label: "En stock" },
  { value: "out", label: "Rupture de stock" },
];

function buildCatalogueHref(data: CataloguePageResult, page: number): string {
  const params = new URLSearchParams();
  if (data.search) params.set("q", data.search);
  if (data.categorySlug) params.set("categorie", data.categorySlug);
  if (data.minPrice !== null) params.set("min", String(data.minPrice));
  if (data.maxPrice !== null) params.set("max", String(data.maxPrice));
  if (data.stock !== "all") params.set("dispo", data.stock);
  if (data.sort !== "recent") params.set("tri", data.sort);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/catalogue?${query}` : "/catalogue";
}

function buildPageItems(current: number, total: number): Array<number | "ellipsis"> {
  if (total <= 1) return [];
  const pages = [...new Set([1, total, current - 1, current, current + 1])]
    .filter((page) => page >= 1 && page <= total)
    .sort((a, b) => a - b);
  const items: Array<number | "ellipsis"> = [];
  let previous = 0;
  for (const page of pages) {
    if (previous > 0 && page - previous > 1) items.push("ellipsis");
    items.push(page);
    previous = page;
  }
  return items;
}

function FilterFields({ data }: { data: CataloguePageResult }) {
  const categories = data.categories.filter((category) => category.is_active);
  return (
    <>
      <fieldset className="mkt-filter-group">
        <legend>Catégories</legend>
        <label className="mkt-radio-row">
          <input type="radio" name="categorie" value="" defaultChecked={data.categorySlug === ""} />
          <span>Toutes</span>
        </label>
        {categories.map((category) => (
          <label className="mkt-radio-row" key={category.id}>
            <input
              type="radio"
              name="categorie"
              value={category.slug}
              defaultChecked={data.categorySlug === category.slug}
            />
            <span>{category.name}</span>
          </label>
        ))}
      </fieldset>

      <fieldset className="mkt-filter-group">
        <legend>Prix (MGA)</legend>
        <div className="mkt-price-fields">
          <label>
            Minimum
            <input
              type="number"
              name="min"
              min={0}
              inputMode="numeric"
              placeholder="0"
              defaultValue={data.minPrice !== null ? String(data.minPrice) : ""}
            />
          </label>
          <label>
            Maximum
            <input
              type="number"
              name="max"
              min={0}
              inputMode="numeric"
              placeholder="Sans limite"
              defaultValue={data.maxPrice !== null ? String(data.maxPrice) : ""}
            />
          </label>
        </div>
      </fieldset>

      <label className="mkt-filter-select">
        Disponibilité
        <select name="dispo" defaultValue={data.stock}>
          {STOCK_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
      </label>

      <div className="mkt-filter-actions">
        <button className="mkt-button" type="submit">Appliquer</button>
        <Link className="mkt-filter-reset" to="/catalogue">Réinitialiser</Link>
      </div>
    </>
  );
}

function CatalogueFilters({ data }: { data: CataloguePageResult }) {
  return (
    <Form
      key={`filters-${data.search}-${data.categorySlug}-${data.minPrice}-${data.maxPrice}-${data.stock}`}
      className="mkt-filter-form"
      method="get"
      action="/catalogue"
    >
      <input type="hidden" name="q" value={data.search} />
      <FilterFields data={data} />
    </Form>
  );
}

function SortForm({ data }: { data: CataloguePageResult }) {
  return (
    <Form
      key={`sort-${data.search}-${data.categorySlug}-${data.minPrice}-${data.maxPrice}-${data.stock}-${data.sort}`}
      className="mkt-sort-form"
      method="get"
      action="/catalogue"
    >
      <input type="hidden" name="q" value={data.search} />
      {data.categorySlug ? <input type="hidden" name="categorie" value={data.categorySlug} /> : null}
      {data.minPrice !== null ? <input type="hidden" name="min" value={data.minPrice} /> : null}
      {data.maxPrice !== null ? <input type="hidden" name="max" value={data.maxPrice} /> : null}
      {data.stock !== "all" ? <input type="hidden" name="dispo" value={data.stock} /> : null}
      <label>
        Trier par
        <select name="tri" defaultValue={data.sort}>
          {SORT_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
      </label>
      <button type="submit" className="mkt-sort-submit">Trier</button>
    </Form>
  );
}

export default function Catalogue() {
  const data = useLoaderData<typeof loader>();
  const categories = data.categories.filter((category) => category.is_active);
  const categoryById = new Map(categories.map((category) => [category.id, category]));
  const selectedCategory = categories.find((category) => category.slug === data.categorySlug);
  const hasFilters = Boolean(
    data.search || data.categorySlug || data.minPrice !== null || data.maxPrice !== null
      || data.stock !== "all",
  );
  const pageItems = buildPageItems(data.page, data.totalPages);

  return (
    <>
      <SiteHeader />
      <main className="mkt-page mkt-catalogue-page" id="main-content" tabIndex={-1}>
        <div className="container">
          <nav className="mkt-breadcrumb" aria-label="Fil d'Ariane">
            <Link to="/">Accueil</Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page">Catalogue</span>
          </nav>

          <header className="mkt-catalogue-header">
            <div>
              <p className="mkt-eyebrow">Tout le catalogue</p>
              <h1>Catalogue</h1>
              <p className="mkt-catalogue-subtitle">
                {selectedCategory
                  ? `Produits de la catégorie ${selectedCategory.name}.`
                  : "Parcourez les produits disponibles et affinez par catégorie, prix ou disponibilité."}
              </p>
            </div>
            <Form
              key={`search-${data.search}-${data.categorySlug}-${data.minPrice}-${data.maxPrice}-${data.stock}-${data.sort}`}
              className="mkt-catalogue-search"
              method="get"
              action="/catalogue"
              role="search"
            >
              {data.categorySlug ? <input type="hidden" name="categorie" value={data.categorySlug} /> : null}
              {data.minPrice !== null ? <input type="hidden" name="min" value={data.minPrice} /> : null}
              {data.maxPrice !== null ? <input type="hidden" name="max" value={data.maxPrice} /> : null}
              {data.stock !== "all" ? <input type="hidden" name="dispo" value={data.stock} /> : null}
              {data.sort !== "recent" ? <input type="hidden" name="tri" value={data.sort} /> : null}
              <label className="sr-only" htmlFor="catalogue-search-input">Rechercher dans le catalogue</label>
              <input
                id="catalogue-search-input"
                name="q"
                type="search"
                defaultValue={data.search}
                placeholder="Rechercher un produit, une catégorie…"
                maxLength={100}
              />
              <button type="submit" className="mkt-button">Rechercher</button>
            </Form>
          </header>

          {data.hasDemoProducts ? <DemoNotice /> : null}

          {data.error ? (
            <section className="mkt-panel mkt-error-panel" role="alert">
              <strong>Le catalogue est momentanément indisponible.</strong>
              <p>Les produits ne peuvent pas être vérifiés pour le moment.</p>
              <a className="mkt-button" href={buildCatalogueHref(data, data.page)}>Réessayer</a>
            </section>
          ) : !data.configured ? (
            <section className="mkt-panel">
              <strong>Le catalogue n&apos;est pas encore relié.</strong>
              <p>Les produits seront affichés dès que la base sera configurée.</p>
            </section>
          ) : (
            <>
              <details className="mkt-catalogue-mobile-filters">
                <summary>Filtres</summary>
                <CatalogueFilters data={data} />
              </details>

              <div className="mkt-catalogue-layout">
                <aside className="mkt-catalogue-sidebar" aria-label="Filtres du catalogue">
                  <CatalogueFilters data={data} />
                </aside>

                <section className="mkt-catalogue-results" aria-label="Résultats du catalogue">
                  <div className="mkt-catalogue-toolbar">
                    <p className="mkt-result-count" aria-live="polite">
                      <strong>{data.total}</strong> produit{data.total > 1 ? "s" : ""}
                    </p>
                    <SortForm data={data} />
                  </div>

                  {data.products.length > 0 ? (
                    <>
                      <div className="mkt-product-grid">
                        {data.products.map((product) => (
                          <ProductCard
                            key={product.id}
                            product={product}
                            categoryName={product.category_id ? categoryById.get(product.category_id)?.name : undefined}
                          />
                        ))}
                      </div>

                      {data.totalPages > 1 ? (
                        <nav className="mkt-pagination" aria-label="Pagination du catalogue">
                          {data.page > 1 ? (
                            <Link className="mkt-page-link" to={buildCatalogueHref(data, data.page - 1)}>
                              ← Précédent
                            </Link>
                          ) : (
                            <span className="mkt-page-link is-disabled">← Précédent</span>
                          )}
                          {pageItems.map((item, index) =>
                            item === "ellipsis" ? (
                              <span className="mkt-page-ellipsis" key={`ellipsis-${index}`}>…</span>
                            ) : (
                              <Link
                                key={item}
                                className={`mkt-page-link${item === data.page ? " is-current" : ""}`}
                                to={buildCatalogueHref(data, item)}
                                aria-current={item === data.page ? "page" : undefined}
                              >
                                {item}
                              </Link>
                            ),
                          )}
                          {data.page < data.totalPages ? (
                            <Link className="mkt-page-link" to={buildCatalogueHref(data, data.page + 1)}>
                              Suivant →
                            </Link>
                          ) : (
                            <span className="mkt-page-link is-disabled">Suivant →</span>
                          )}
                        </nav>
                      ) : null}
                    </>
                  ) : (
                    <section className="mkt-panel mkt-empty-panel">
                      <span className="mkt-empty-mark" aria-hidden="true">∅</span>
                      <strong>{hasFilters ? "Aucun produit ne correspond." : "Le catalogue est en préparation."}</strong>
                      <p>
                        {hasFilters
                          ? "Essayez d'élargir vos critères de recherche."
                          : "Les premiers produits publiés apparaîtront ici."}
                      </p>
                      {hasFilters ? <Link className="mkt-button" to="/catalogue">Réinitialiser les filtres</Link> : null}
                    </section>
                  )}
                </section>
              </div>
            </>
          )}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
