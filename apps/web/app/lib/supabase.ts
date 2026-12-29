import { toPublicProductImageUrl } from "./product-images.ts";

type CatalogueEnv = {
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
};

export type CatalogueCategory = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  sort_order: number;
};

export type HeaderCategory = {
  id: string;
  name: string;
  slug: string;
};

export type CatalogueProduct = {
  id: string;
  category_id: string | null;
  name: string;
  slug: string;
  short_description: string | null;
  description: string | null;
  product_type: string;
  origin: string;
  price_mga: number | null;
  compare_at_price_mga: number | null;
  discount_percent: number;
  currency: string;
  cover_image_url: string | null;
  stock_quantity: number;
  published_at: string | null;
  status: string;
  is_demo: boolean;
  is_featured: boolean;
  seller_profile_id: string | null;
};

export type CatalogueProductImage = {
  id: string;
  url: string;
  alt_text: string | null;
  sort_order: number;
  is_cover: boolean;
};

export type CatalogueProductVariant = {
  id: string;
  name: string;
  stock_quantity: number;
  sort_order: number;
};

export type HomeFeedSort = "recent" | "price-asc" | "price-desc";

export type HomeFeedCategory = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  sort_order: number;
  is_active: boolean;
};

export type HomeFeedProduct = {
  id: string;
  category_id: string | null;
  name: string;
  slug: string;
  short_description: string | null;
  description: string | null;
  product_type: string;
  origin: string;
  price_mga: number | null;
  compare_at_price_mga: number | null;
  discount_percent: number;
  currency: string;
  cover_image_url: string | null;
  published_at: string | null;
  available: boolean;
  is_demo: boolean;
  is_featured: boolean;
  seller_profile_id: string | null;
};

export type HomeFeedQuery = {
  search: string;
  categorySlug: string;
  sort: HomeFeedSort;
  page: number;
};

export type HomeFeedResult = {
  configured: boolean;
  products: HomeFeedProduct[];
  categories: HomeFeedCategory[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  search: string;
  categorySlug: string;
  sort: HomeFeedSort;
  error: "unavailable" | null;
};

export type MarketplaceHomeResult = {
  configured: boolean;
  categories: HomeFeedCategory[];
  newArrivals: HomeFeedProduct[];
  featured: HomeFeedProduct[];
  promotions: HomeFeedProduct[];
  catalogue: HomeFeedProduct[];
  hasDemoProducts: boolean;
  hasFeaturedProducts: boolean;
  error: "unavailable" | null;
};

export type CatalogueSort = "recent" | "price-asc" | "price-desc" | "name";
export type CatalogueStockFilter = "all" | "in" | "out";

export type CatalogueQuery = {
  search: string;
  categorySlug: string;
  minPrice: number | null;
  maxPrice: number | null;
  stock: CatalogueStockFilter;
  sort: CatalogueSort;
  page: number;
};

export type CataloguePageResult = {
  configured: boolean;
  categories: HomeFeedCategory[];
  products: CatalogueProduct[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  search: string;
  categorySlug: string;
  minPrice: number | null;
  maxPrice: number | null;
  stock: CatalogueStockFilter;
  sort: CatalogueSort;
  hasDemoProducts: boolean;
  error: "unavailable" | null;
};

export type ProductDetailResult = {
  configured: boolean;
  product: CatalogueProduct | null;
  images: CatalogueProductImage[];
  variants: CatalogueProductVariant[];
  similar: CatalogueProduct[];
  category: ProductCategoryRef | null;
  sellerName: string | null;
  error: "unavailable" | null;
};

export type ProductCategoryRef = {
  id: string;
  name: string;
  slug: string;
};

export type CatalogueLoadError = "unavailable" | null;

const HOME_FEED_PAGE_SIZE = 9;
const CATALOGUE_PAGE_SIZE = 15;
const PUBLIC_PRODUCT_COLUMNS =
  "id,category_id,name,slug,short_description,description,product_type,origin,price_mga,compare_at_price_mga,discount_percent,currency,cover_image_url,stock_quantity,published_at,status,is_demo,is_featured,seller_profile_id";
const PUBLIC_UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type HomeFeedRow = Omit<HomeFeedProduct, "available"> & {
  stock_quantity: number;
};

function toHomeFeedProducts(rows: HomeFeedRow[]): HomeFeedProduct[] {
  return rows.map(({ stock_quantity, ...product }) => ({
    ...product,
    is_demo: product.is_demo === true,
    is_featured: product.is_featured === true,
    available: stock_quantity > 0,
  }));
}

function toCatalogueProducts(rows: CatalogueProduct[]): CatalogueProduct[] {
  return rows.map((row) => ({
    ...row,
    is_demo: row.is_demo === true,
    is_featured: row.is_featured === true,
  }));
}

export function getSupabaseConfig(env: unknown): { url: string; anonKey: string } | null {
  const runtimeEnv = env as CatalogueEnv;
  const url = runtimeEnv.SUPABASE_URL?.trim();
  const anonKey = runtimeEnv.SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) return null;
  return { url: url.replace(/\/+$/, ""), anonKey };
}

async function selectRows<T>(config: { url: string; anonKey: string }, table: string, query: string): Promise<T[]> {
  const response = await fetch(`${config.url}/rest/v1/${table}?${query}`, {
    headers: {
      apikey: config.anonKey,
      Authorization: `Bearer ${config.anonKey}`,
      Accept: "application/json",
    },
  });
  if (!response.ok) {
    throw new Error(`Supabase ${table} request failed with HTTP ${response.status}`);
  }
  const data: unknown = await response.json();
  if (!Array.isArray(data)) {
    throw new Error(`Supabase ${table} returned a non-array payload`);
  }
  return data as T[];
}

async function selectRowsWithCount<T>(
  config: { url: string; anonKey: string },
  table: string,
  query: string,
): Promise<{ rows: T[]; total: number }> {
  const response = await fetch(`${config.url}/rest/v1/${table}?${query}`, {
    headers: {
      apikey: config.anonKey,
      Authorization: `Bearer ${config.anonKey}`,
      Accept: "application/json",
      Prefer: "count=exact",
    },
  });
  if (!response.ok) {
    throw new Error(`Supabase ${table} request failed with HTTP ${response.status}`);
  }
  const data: unknown = await response.json();
  if (!Array.isArray(data)) {
    throw new Error(`Supabase ${table} returned a non-array payload`);
  }

  let total = data.length;
  const contentRange = response.headers.get("content-range");
  const totalPart = contentRange?.split("/").at(-1);
  if (totalPart && totalPart !== "*") {
    const parsed = Number.parseInt(totalPart, 10);
    if (Number.isFinite(parsed)) total = parsed;
  }
  return { rows: data as T[], total };
}

export async function loadCatalogue(env: unknown): Promise<{
  configured: boolean;
  categories: CatalogueCategory[];
  products: CatalogueProduct[];
  error: CatalogueLoadError;
}> {
  const config = getSupabaseConfig(env);
  if (!config) {
    return { configured: false, categories: [], products: [], error: null };
  }

  try {
    const [categories, products] = await Promise.all([
      selectRows<CatalogueCategory>(
        config,
        "categories",
        "select=id,name,slug,description,sort_order&is_active=eq.true&order=sort_order.asc",
      ),
      selectRows<CatalogueProduct>(
        config,
        "products",
        `select=${PUBLIC_PRODUCT_COLUMNS}&status=eq.published&order=name.asc`,
      ),
    ]);

    return {
      configured: true,
      categories,
      products: products.map((product) => ({
        ...product,
        is_demo: product.is_demo === true,
        is_featured: product.is_featured === true,
      })),
      error: null,
    };
  } catch (error) {
    console.error("Catalogue load failed", error);
    return { configured: true, categories: [], products: [], error: "unavailable" };
  }
}

export async function loadHeaderCategories(env: unknown): Promise<HeaderCategory[]> {
  const config = getSupabaseConfig(env);
  if (!config) return [];

  try {
    return await selectRows<HeaderCategory>(
      config,
      "categories",
      "select=id,name,slug&is_active=eq.true&order=sort_order.asc",
    );
  } catch (error) {
    console.error("Header categories load failed", error);
    return [];
  }
}

function sanitizeFeedSearch(raw: string): string {
  return raw
    .trim()
    .replace(/["'%*(),\\]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100)
    .trim();
}

export async function loadHomeFeed(
  env: unknown,
  query: HomeFeedQuery,
): Promise<HomeFeedResult> {
  const config = getSupabaseConfig(env);
  const sort: HomeFeedSort =
    query.sort === "price-asc" || query.sort === "price-desc" ? query.sort : "recent";
  if (!config) {
    return {
      configured: false,
      products: [],
      categories: [],
      total: 0,
      page: 1,
      pageSize: HOME_FEED_PAGE_SIZE,
      totalPages: 0,
      search: sanitizeFeedSearch(query.search),
      categorySlug: query.categorySlug,
      sort,
      error: null,
    };
  }

  try {
    const categories = await selectRows<HomeFeedCategory>(
      config,
      "categories",
      "select=id,name,slug,description,sort_order,is_active&order=sort_order.asc",
    );
    const activeCategories = categories.filter((category) => category.is_active);
    const selectedCategory = query.categorySlug
      ? activeCategories.find((category) => category.slug === query.categorySlug) ?? null
      : null;
    const search = sanitizeFeedSearch(query.search);
    const requestedPage = Number.isInteger(query.page) && query.page > 0 ? query.page : 1;
    const order =
      sort === "price-asc"
        ? "price_mga.asc.nullslast,published_at.desc.nullslast,id.desc"
        : sort === "price-desc"
          ? "price_mga.desc.nullslast,published_at.desc.nullslast,id.desc"
          : "published_at.desc.nullslast,id.desc";

    const buildQuery = (page: number) => {
      const params = [
        `select=${PUBLIC_PRODUCT_COLUMNS}`,
        "status=eq.published",
        `order=${order}`,
        `limit=${HOME_FEED_PAGE_SIZE}`,
        `offset=${(page - 1) * HOME_FEED_PAGE_SIZE}`,
      ];
      if (selectedCategory) params.push(`category_id=eq.${selectedCategory.id}`);
      if (search) {
        const pattern = encodeURIComponent(`*${search}*`);
        params.push(
          `or=(name.ilike.${pattern},short_description.ilike.${pattern},description.ilike.${pattern})`,
        );
      }
      return params.join("&");
    };

    let currentPage = requestedPage;
    let result = await selectRowsWithCount<CatalogueProduct>(
      config,
      "products",
      buildQuery(currentPage),
    );
    let totalPages = result.total > 0 ? Math.ceil(result.total / HOME_FEED_PAGE_SIZE) : 0;
    if (result.rows.length === 0 && result.total > 0 && currentPage > totalPages) {
      currentPage = totalPages;
      result = await selectRowsWithCount<CatalogueProduct>(
        config,
        "products",
        buildQuery(currentPage),
      );
    } else if (result.total === 0) {
      currentPage = 1;
    }
    totalPages = result.total > 0 ? Math.ceil(result.total / HOME_FEED_PAGE_SIZE) : 0;

    return {
      configured: true,
      products: toHomeFeedProducts(result.rows),
      categories,
      total: result.total,
      page: currentPage,
      pageSize: HOME_FEED_PAGE_SIZE,
      totalPages,
      search,
      categorySlug: selectedCategory?.slug ?? "",
      sort,
      error: null,
    };
  } catch (error) {
    console.error("Home feed load failed", error);
    return {
      configured: true,
      products: [],
      categories: [],
      total: 0,
      page: 1,
      pageSize: HOME_FEED_PAGE_SIZE,
      totalPages: 0,
      search: sanitizeFeedSearch(query.search),
      categorySlug: query.categorySlug,
      sort,
      error: "unavailable",
    };
  }
}

export async function loadMarketplaceHome(env: unknown): Promise<MarketplaceHomeResult> {
  const empty: MarketplaceHomeResult = {
    configured: false,
    categories: [],
    newArrivals: [],
    featured: [],
    promotions: [],
    catalogue: [],
    hasDemoProducts: false,
    hasFeaturedProducts: false,
    error: null,
  };
  const config = getSupabaseConfig(env);
  if (!config) return empty;

  try {
    const base = `select=${PUBLIC_PRODUCT_COLUMNS}&status=eq.published`;
    const [categories, newRows, featuredRows, promotionRows, catalogueRows] = await Promise.all([
      selectRows<HomeFeedCategory>(
        config,
        "categories",
        "select=id,name,slug,description,sort_order,is_active&order=sort_order.asc",
      ),
      selectRows<HomeFeedRow>(
        config,
        "products",
        `${base}&order=published_at.desc.nullslast,id.desc&limit=10`,
      ),
      selectRows<HomeFeedRow>(
        config,
        "products",
        `${base}&is_featured=eq.true&order=published_at.desc.nullslast,id.desc&limit=5`,
      ),
      selectRows<HomeFeedRow>(
        config,
        "products",
        `${base}&discount_percent=gt.0&order=discount_percent.desc,price_mga.asc.nullslast,id.desc&limit=5`,
      ),
      selectRows<HomeFeedRow>(
        config,
        "products",
        `${base}&order=name.asc,id.asc&limit=10`,
      ),
    ]);

    const newArrivals = toHomeFeedProducts(newRows);
    const featured = toHomeFeedProducts(featuredRows);
    const promotions = toHomeFeedProducts(promotionRows);
    const catalogue = toHomeFeedProducts(catalogueRows);
    const all = [...newArrivals, ...featured, ...promotions, ...catalogue];

    return {
      configured: true,
      categories,
      newArrivals,
      featured,
      promotions,
      catalogue,
      hasDemoProducts: all.some((product) => product.is_demo),
      hasFeaturedProducts: featured.length > 0,
      error: null,
    };
  } catch (error) {
    console.error("Marketplace home load failed", error);
    return { ...empty, configured: true, error: "unavailable" };
  }
}

export async function loadCataloguePage(
  env: unknown,
  query: CatalogueQuery,
): Promise<CataloguePageResult> {
  const config = getSupabaseConfig(env);
  const search = sanitizeFeedSearch(query.search);
  const sort: CatalogueSort =
    query.sort === "price-asc" || query.sort === "price-desc" || query.sort === "name"
      ? query.sort
      : "recent";
  const stock: CatalogueStockFilter =
    query.stock === "in" || query.stock === "out" ? query.stock : "all";
  const minPrice =
    Number.isSafeInteger(query.minPrice) && (query.minPrice ?? -1) >= 0
      ? query.minPrice
      : null;
  const maxPrice =
    Number.isSafeInteger(query.maxPrice) && (query.maxPrice ?? -1) >= 0
      ? query.maxPrice
      : null;
  const requestedPage = Number.isInteger(query.page) && query.page > 0 ? query.page : 1;

  const empty: CataloguePageResult = {
    configured: false,
    categories: [],
    products: [],
    total: 0,
    page: 1,
    pageSize: CATALOGUE_PAGE_SIZE,
    totalPages: 0,
    search,
    categorySlug: query.categorySlug,
    minPrice,
    maxPrice,
    stock,
    sort,
    hasDemoProducts: false,
    error: null,
  };
  if (!config) return empty;

  try {
    const categories = await selectRows<HomeFeedCategory>(
      config,
      "categories",
      "select=id,name,slug,description,sort_order,is_active&order=sort_order.asc",
    );
    const activeCategories = categories.filter((category) => category.is_active);
    const selectedCategory = query.categorySlug
      ? activeCategories.find((category) => category.slug === query.categorySlug) ?? null
      : null;
    const matchingCategoryIds = search
      ? activeCategories
          .filter((category) =>
            `${category.name} ${category.slug}`.toLowerCase().includes(search.toLowerCase()),
          )
          .map((category) => category.id)
      : [];
    const order =
      sort === "price-asc"
        ? "price_mga.asc.nullslast,published_at.desc.nullslast,id.desc"
        : sort === "price-desc"
          ? "price_mga.desc.nullslast,published_at.desc.nullslast,id.desc"
          : sort === "name"
            ? "name.asc,id.asc"
            : "published_at.desc.nullslast,id.desc";

    const buildQuery = (page: number) => {
      const params = [
        `select=${PUBLIC_PRODUCT_COLUMNS}`,
        "status=eq.published",
        `order=${order}`,
        `limit=${CATALOGUE_PAGE_SIZE}`,
        `offset=${(page - 1) * CATALOGUE_PAGE_SIZE}`,
      ];
      if (selectedCategory) params.push(`category_id=eq.${selectedCategory.id}`);
      if (search) {
        const pattern = encodeURIComponent(`*${search}*`);
        const orParts = [
          `name.ilike.${pattern}`,
          `short_description.ilike.${pattern}`,
          `description.ilike.${pattern}`,
        ];
        if (matchingCategoryIds.length > 0) {
          orParts.push(`category_id.in.(${matchingCategoryIds.join(",")})`);
        }
        params.push(`or=(${orParts.join(",")})`);
      }
      if (minPrice !== null) params.push(`price_mga=gte.${minPrice}`);
      if (maxPrice !== null) params.push(`price_mga=lte.${maxPrice}`);
      if (stock === "in") params.push("stock_quantity=gt.0");
      if (stock === "out") params.push("stock_quantity=eq.0");
      return params.join("&");
    };

    let currentPage = requestedPage;
    let result = await selectRowsWithCount<CatalogueProduct>(
      config,
      "products",
      buildQuery(currentPage),
    );
    let totalPages = result.total > 0 ? Math.ceil(result.total / CATALOGUE_PAGE_SIZE) : 0;
    if (result.rows.length === 0 && result.total > 0 && currentPage > totalPages) {
      currentPage = totalPages;
      result = await selectRowsWithCount<CatalogueProduct>(
        config,
        "products",
        buildQuery(currentPage),
      );
    } else if (result.total === 0) {
      currentPage = 1;
    }
    totalPages = result.total > 0 ? Math.ceil(result.total / CATALOGUE_PAGE_SIZE) : 0;
    const products = toCatalogueProducts(result.rows);

    return {
      configured: true,
      categories,
      products,
      total: result.total,
      page: currentPage,
      pageSize: CATALOGUE_PAGE_SIZE,
      totalPages,
      search,
      categorySlug: selectedCategory?.slug ?? "",
      minPrice,
      maxPrice,
      stock,
      sort,
      hasDemoProducts: products.some((product) => product.is_demo),
      error: null,
    };
  } catch (error) {
    console.error("Catalogue page load failed", error);
    return {
      ...empty,
      configured: true,
      error: "unavailable",
    };
  }
}

export async function loadProductAssets(
  env: unknown,
  productId: string,
): Promise<{
  images: CatalogueProductImage[];
  variants: CatalogueProductVariant[];
}> {
  const config = getSupabaseConfig(env);
  if (!config) return { images: [], variants: [] };

  try {
    const productFilter = encodeURIComponent(productId);
    const [images, variants] = await Promise.all([
      selectRows<CatalogueProductImage>(
        config,
        "product_images",
        `select=id,url,alt_text,sort_order,is_cover&product_id=eq.${productFilter}&order=is_cover.desc,sort_order.asc`,
      ),
      selectRows<CatalogueProductVariant>(
        config,
        "product_variants",
        `select=id,name,stock_quantity,sort_order&product_id=eq.${productFilter}&order=sort_order.asc`,
      ),
    ]);
    return {
      images: images.map((image) => ({
        ...image,
        url: toPublicProductImageUrl(image),
      })),
      variants,
    };
  } catch (error) {
    console.error("Product media load failed", error);
    return { images: [], variants: [] };
  }
}

async function loadSimilarProducts(
  env: unknown,
  productId: string,
  categoryId: string | null,
): Promise<CatalogueProduct[]> {
  if (!categoryId) return [];
  const config = getSupabaseConfig(env);
  if (!config) return [];
  try {
    const rows = await selectRows<CatalogueProduct>(
      config,
      "products",
      `select=${PUBLIC_PRODUCT_COLUMNS}&status=eq.published&category_id=eq.${encodeURIComponent(categoryId)}&id=neq.${encodeURIComponent(productId)}&order=published_at.desc.nullslast,id.desc&limit=3`,
    );
    return rows.map((product) => ({
      ...product,
      is_demo: product.is_demo === true,
      is_featured: product.is_featured === true,
    }));
  } catch (error) {
    console.error("Similar products load failed", error);
    return [];
  }
}

async function loadPublicSellerName(
  config: { url: string; anonKey: string },
  sellerProfileId: string,
): Promise<string | null> {
  try {
    const response = await fetch(`${config.url}/rest/v1/rpc/public_seller_display_name`, {
      method: "POST",
      headers: {
        apikey: config.anonKey,
        Authorization: `Bearer ${config.anonKey}`,
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ p_seller_profile_id: sellerProfileId }),
    });
    if (!response.ok) return null;
    const data: unknown = await response.json();
    return typeof data === "string" && data.trim() ? data.trim() : null;
  } catch {
    return null;
  }
}

export async function loadProductDetail(
  env: unknown,
  slug: string,
): Promise<ProductDetailResult> {
  const config = getSupabaseConfig(env);
  if (!config) {
    return {
      configured: false,
      product: null,
      images: [],
      variants: [],
      similar: [],
      category: null,
      sellerName: null,
      error: null,
    };
  }

  const normalizedSlug = slug.trim().toLowerCase();
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(normalizedSlug) || normalizedSlug.length > 120) {
    return {
      configured: true,
      product: null,
      images: [],
      variants: [],
      similar: [],
      category: null,
      sellerName: null,
      error: null,
    };
  }

  try {
    const products = await selectRows<CatalogueProduct>(
      config,
      "products",
      `select=${PUBLIC_PRODUCT_COLUMNS}&status=eq.published&slug=eq.${encodeURIComponent(normalizedSlug)}&limit=1`,
    );
    const product = products[0]
      ? {
          ...products[0],
          is_demo: products[0].is_demo === true,
          is_featured: products[0].is_featured === true,
        }
      : null;
    if (!product) {
      return {
        configured: true,
        product: null,
        images: [],
        variants: [],
      similar: [],
      category: null,
      sellerName: null,
      error: null,
      };
    }
    if (
      product.status !== "published"
      || product.slug !== normalizedSlug
      || !PUBLIC_UUID_PATTERN.test(product.id)
    ) {
      return {
        configured: true,
        product: null,
        images: [],
        variants: [],
      similar: [],
      category: null,
      sellerName: null,
      error: null,
      };
    }

    const [assets, similar, categories, sellerName] = await Promise.all([
      loadProductAssets(env, product.id),
      loadSimilarProducts(env, product.id, product.category_id),
      product.category_id
        ? selectRows<ProductCategoryRef>(
            config,
            "categories",
            `select=id,name,slug&id=eq.${encodeURIComponent(product.category_id)}&limit=1`,
          ).catch(() => [])
        : Promise.resolve([]),
      product.seller_profile_id
        ? loadPublicSellerName(config, product.seller_profile_id)
        : Promise.resolve(null),
    ]);
    return {
      configured: true,
      product,
      images: assets.images,
      variants: assets.variants,
      similar,
      category: categories[0] ?? null,
      sellerName,
      error: null,
    };
  } catch (error) {
    console.error("Product detail load failed", error);
    return {
      configured: true,
      product: null,
      images: [],
      variants: [],
      similar: [],
      category: null,
      sellerName: null,
      error: "unavailable",
    };
  }
}
