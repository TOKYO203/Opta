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

export type CatalogueLoadError = "unavailable" | null;

const HOME_FEED_PAGE_SIZE = 9;

type HomeFeedRow = Omit<HomeFeedProduct, "available"> & {
  stock_quantity: number;
};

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
        "select=id,category_id,name,slug,short_description,description,product_type,origin,price_mga,compare_at_price_mga,discount_percent,currency,cover_image_url&status=eq.published&order=name.asc",
      ),
    ]);

    return { configured: true, categories, products, error: null };
  } catch (error) {
    console.error("Catalogue load failed", error);
    return { configured: true, categories: [], products: [], error: "unavailable" };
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
        "select=id,category_id,name,slug,short_description,description,product_type,origin,price_mga,compare_at_price_mga,discount_percent,currency,cover_image_url,stock_quantity,published_at",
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
    let result = await selectRowsWithCount<HomeFeedRow>(
      config,
      "products",
      buildQuery(currentPage),
    );
    let totalPages = result.total > 0 ? Math.ceil(result.total / HOME_FEED_PAGE_SIZE) : 0;
    if (result.rows.length === 0 && result.total > 0 && currentPage > totalPages) {
      currentPage = totalPages;
      result = await selectRowsWithCount<HomeFeedRow>(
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
      products: result.rows.map(({ stock_quantity, ...product }) => ({
        ...product,
        available: stock_quantity > 0,
      })),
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
        `select=id,name,sort_order&product_id=eq.${productFilter}&order=sort_order.asc`,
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
