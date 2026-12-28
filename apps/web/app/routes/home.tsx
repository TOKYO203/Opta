import { Form, Link, useLoaderData, useNavigation } from "react-router";
import { cloudflareContext } from "../lib/cloudflare-context";
import { loadHomeFeed } from "../lib/supabase";
import type { HomeFeedResult, HomeFeedSort } from "../lib/supabase";
import { FeedProductCard } from "../components/feed-product-card";
import { SiteHeader } from "../components/site-header";
import { SiteFooter } from "../components/site-footer";
import type { Route } from "./+types/home";

const SORT_OPTIONS: Array<{ value: HomeFeedSort; label: string }> = [
  { value: "recent", label: "Plus récentes" },
  { value: "price-asc", label: "Prix croissant" },
  { value: "price-desc", label: "Prix décroissant" },
];

export function meta({}: Route.MetaArgs) {
  return [
    { title: "OPTA — Le fil des nouveautés." },
    {
      name: "description",
      content:
        "Découvrez les produits et kits publiés par OPTA : prix en ariary, disponibilité réelle et fiches détaillées.",
    },
    { property: "og:type", content: "website" },
    { property: "og:site_name", content: "OPTA Madagascar" },
    { property: "og:title", content: "OPTA — Le fil des nouveautés." },
    {
      property: "og:description",
      content: "Les dernières publications OPTA, à découvrir au fil du catalogue.",
    },
    { name: "twitter:card", content: "summary" },
  ];
}

export async function loader({ context, request }: Route.LoaderArgs): Promise<HomeFeedResult> {
  const { env } = context.get(cloudflareContext);
  const url = new URL(request.url);
  const search = (url.searchParams.get("q") ?? "").trim().slice(0, 100);
  const categorySlug = (url.searchParams.get("categorie") ?? "").trim();
  const rawSort = (url.searchParams.get("tri") ?? "").trim();
  const sort: HomeFeedSort =
    rawSort === "price-asc" || rawSort === "price-desc" ? rawSort : "recent";
  const rawPage = Number.parseInt(url.searchParams.get("page") ?? "1", 10);
  const page = Number.isFinite(rawPage) && rawPage > 0 ? Math.min(rawPage, 1000) : 1;

  return loadHomeFeed(env, { search, categorySlug, sort, page });
}

function buildFeedHref({
  search,
  categorySlug,
  sort,
  page,
}: {
  search?: string;
  categorySlug?: string;
  sort?: HomeFeedSort;
  page?: number;
}): string {
  const params = new URLSearchParams();
  if (search) params.set("q", search);
  if (categorySlug) params.set("categorie", categorySlug);
  if (sort && sort !== "recent") params.set("tri", sort);
  if (page && page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/?${query}` : "/";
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

function FeedSkeleton() {
  return (
    <>
      <p className="feed-loading" role="status" aria-live="polite">
        <span className="feed-loading-dot" aria-hidden="true" /> Chargement des publications…
      </p>
      <div className="feed-skeleton-grid" aria-hidden="true">
        {Array.from({ length: 6 }, (_, index) => (
          <div className="feed-skeleton-card" key={index}>
            <div className="feed-skeleton-media" />
            <div className="feed-skeleton-body">
              <span className="feed-skeleton-line feed-skeleton-line-short" />
              <span className="feed-skeleton-line feed-skeleton-line-title" />
              <span className="feed-skeleton-line" />
              <span className="feed-skeleton-line" />
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

export default function Home() {
  const feed = useLoaderData<typeof loader>();
  const navigation = useNavigation();
  const isLoading =
    navigation.state !== "idle" && navigation.location?.pathname === "/";
  const activeCategories = feed.categories.filter((category) => category.is_active);
  const categoryNameById = new Map(
    feed.categories.map((category) => [category.id, category.name]),
  );
  const hasFilters = Boolean(
    feed.search || feed.categorySlug || feed.sort !== "recent",
  );
  const pageItems = buildPageItems(feed.page, feed.totalPages);
  const resultLabel = isLoading
    ? "Mise à jour…"
    : feed.configured && !feed.error
      ? `${feed.total} publication${feed.total > 1 ? "s" : ""}`
      : null;

  return (
    <>
      <SiteHeader />

      <main className="container" id="main-content" tabIndex={-1}>
        <section className="feed-hero" aria-labelledby="home-title">
          <div className="feed-hero-copy">
            <p className="eyebrow"><span className="status-dot" /> Fil d'actualité OPTA</p>
            <h1 id="home-title">Les nouveautés,<br /><em>au fil des publications.</em></h1>
            <p className="lead">
              Parcourez les produits et kits publiés par OPTA : prix en ariary,
              disponibilité réelle et fiches claires à consulter.
            </p>
            <Form
              key={`search-${feed.search}-${feed.categorySlug}-${feed.sort}`}
              className="feed-search"
              method="get"
              action="/"
              preventScrollReset
              role="search"
            >
              {feed.categorySlug ? (
                <input type="hidden" name="categorie" value={feed.categorySlug} />
              ) : null}
              {feed.sort !== "recent" ? (
                <input type="hidden" name="tri" value={feed.sort} />
              ) : null}
              <label className="sr-only" htmlFor="feed-q">Rechercher un produit</label>
              <input
                id="feed-q"
                name="q"
                type="search"
                defaultValue={feed.search}
                placeholder="Rechercher un kit, un article, une catégorie…"
                maxLength={100}
              />
              <button className="button button-primary" type="submit">Rechercher</button>
            </Form>

            {activeCategories.length > 0 ? (
              <div className="feed-category-chips" aria-label="Catégories disponibles">
                {activeCategories.slice(0, 5).map((category) => (
                  <Link
                    key={category.id}
                    to={`${buildFeedHref({ categorySlug: category.slug })}#fil`}
                    aria-current={feed.categorySlug === category.slug ? "page" : undefined}
                  >
                    {category.name}
                  </Link>
                ))}
              </div>
            ) : null}
          </div>

          <aside className="feed-hero-panel" aria-label="Principe du fil OPTA">
            <span className="feed-hero-panel-mark">OPTA<span>.</span></span>
            <div className="feed-hero-panel-copy">
              <p className="section-kicker">Fil public</p>
              <strong>Chaque publication validée apparaît ici.</strong>
              <p>
                Les produits non publiés restent invisibles jusqu'à leur
                publication par l'administration.
              </p>
            </div>
          </aside>
        </section>

        <section
          className="feed-section"
          id="fil"
          aria-labelledby="feed-title"
          aria-busy={isLoading}
        >
          <header className="feed-heading">
            <div>
              <p className="section-kicker">Publications</p>
              <h2 id="feed-title">Le fil des nouveautés</h2>
              <p className="feed-heading-note">
                Les produits publiés par OPTA, les plus récents en premier.
              </p>
            </div>
            {resultLabel ? (
              <p className="feed-result-count" aria-live="polite">
                {resultLabel}
              </p>
            ) : null}
          </header>

          <Form
            key={`filters-${feed.search}-${feed.categorySlug}-${feed.sort}`}
            className="feed-toolbar"
            method="get"
            action="/"
            preventScrollReset
          >
            <input type="hidden" name="q" value={feed.search} />
            <label>
              Catégorie
              <select name="categorie" defaultValue={feed.categorySlug}>
                <option value="">Toutes les catégories</option>
                {activeCategories.map((category) => (
                  <option key={category.id} value={category.slug}>
                    {category.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Tri
              <select name="tri" defaultValue={feed.sort}>
                {SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <div className="feed-toolbar-actions">
              <button className="button button-primary" type="submit">Appliquer</button>
              {hasFilters ? (
                <Link className="text-link" to="/#fil">Réinitialiser</Link>
              ) : null}
            </div>
          </Form>

          {isLoading ? (
            <FeedSkeleton />
          ) : feed.error ? (
            <div className="feed-state" role="alert">
              <span className="feed-state-mark" aria-hidden="true">!</span>
              <h3>Le fil est momentanément indisponible</h3>
              <p>
                Les publications ne peuvent pas être vérifiées pour le moment.
                Réessayez dans quelques instants.
              </p>
              <Form method="get" action="/" preventScrollReset>
                <input type="hidden" name="q" value={feed.search} />
                <input type="hidden" name="categorie" value={feed.categorySlug} />
                <input type="hidden" name="tri" value={feed.sort} />
                {feed.page > 1 ? (
                  <input type="hidden" name="page" value={String(feed.page)} />
                ) : null}
                <button className="button button-primary" type="submit">Réessayer</button>
              </Form>
            </div>
          ) : !feed.configured ? (
            <div className="feed-state">
              <span className="feed-state-mark" aria-hidden="true">∞</span>
              <h3>Le fil n'est pas encore connecté</h3>
              <p>
                La connexion à la base de données sera annoncée dès que le
                catalogue sera prêt à être consulté.
              </p>
            </div>
          ) : feed.products.length === 0 ? (
            <div className="feed-state">
              <span className="feed-state-mark" aria-hidden="true">∅</span>
              <h3>{hasFilters ? "Aucun résultat" : "Le fil est encore vide"}</h3>
              <p>
                {hasFilters
                  ? "Aucune publication ne correspond à ces filtres."
                  : "Les produits publiés par l'administration apparaîtront ici automatiquement."}
              </p>
              {hasFilters ? (
                <Link className="button button-primary" to="/#fil">
                  Réinitialiser les filtres
                </Link>
              ) : null}
            </div>
          ) : (
            <div className="feed-grid">
              {feed.products.map((product) => (
                <FeedProductCard
                  key={product.id}
                  product={product}
                  categoryName={
                    product.category_id
                      ? categoryNameById.get(product.category_id) ?? "Catalogue OPTA"
                      : "Catalogue OPTA"
                  }
                />
              ))}
            </div>
          )}

          {!isLoading && !feed.error && feed.configured && feed.totalPages > 1 ? (
            <nav className="feed-pagination" aria-label="Pagination du fil">
              {feed.page > 1 ? (
                <Link
                  className="feed-page-link"
                  to={`${buildFeedHref({
                    search: feed.search,
                    categorySlug: feed.categorySlug,
                    sort: feed.sort,
                    page: feed.page - 1,
                  })}#fil`}
                >
                  ← Précédente
                </Link>
              ) : (
                <span className="feed-page-link is-disabled">← Précédente</span>
              )}

              {pageItems.map((item, index) =>
                item === "ellipsis" ? (
                  <span className="feed-page-ellipsis" key={`ellipsis-${index}`}>…</span>
                ) : (
                  <Link
                    key={item}
                    className={`feed-page-link${item === feed.page ? " is-current" : ""}`}
                    to={`${buildFeedHref({
                      search: feed.search,
                      categorySlug: feed.categorySlug,
                      sort: feed.sort,
                      page: item,
                    })}#fil`}
                    aria-current={item === feed.page ? "page" : undefined}
                  >
                    {item}
                  </Link>
                ),
              )}

              {feed.page < feed.totalPages ? (
                <Link
                  className="feed-page-link"
                  to={`${buildFeedHref({
                    search: feed.search,
                    categorySlug: feed.categorySlug,
                    sort: feed.sort,
                    page: feed.page + 1,
                  })}#fil`}
                >
                  Suivante →
                </Link>
              ) : (
                <span className="feed-page-link is-disabled">Suivante →</span>
              )}
            </nav>
          ) : null}
        </section>

        <section className="approach-section" id="demarche">
          <div>
            <p className="section-kicker">Notre engagement</p>
            <h2>Clair sur les produits.<br /><em>Clair sur les conditions.</em></h2>
          </div>
          <div className="approach-copy">
            <p>
              OPTA publie ses propres produits et kits. Chaque fiche présente
              l'origine, le prix en ariary et la disponibilité connue au moment
              de la consultation.
            </p>
            <ul className="promise-list">
              <li><span>01</span> Origine du produit clairement indiquée</li>
              <li><span>02</span> Prix en ariary et disponibilité affichée</li>
              <li><span>03</span> Photos et description avant publication</li>
            </ul>
            <Link className="button button-light" to="/#fil">
              Parcourir les publications
            </Link>
          </div>
        </section>

        <section className="seller-invitation" aria-labelledby="seller-invitation-title">
          <div>
            <p className="section-kicker">Vous êtes vendeur à Madagascar ?</p>
            <h2 id="seller-invitation-title">Préparons ensemble la suite.</h2>
          </div>
          <div className="seller-invitation-copy">
            <p>
              OPTA prépare l'accueil de vendeurs partenaires. Découvrez notre
              démarche et les informations qui seront utiles avant l'ouverture
              des candidatures.
            </p>
            <Link className="text-link" to="/vendeurs">
              Découvrir l'espace vendeurs <span aria-hidden="true">↗</span>
            </Link>
          </div>
        </section>
      </main>

      <SiteFooter />
    </>
  );
}
