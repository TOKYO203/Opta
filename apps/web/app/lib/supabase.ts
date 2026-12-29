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

export type CatalogueLoadError = "unavailable" | null;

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
        // published_at is not part of the public column grants. Keep the public
        // query aligned with the granted columns and sort by a public field.
        "select=id,category_id,name,slug,short_description,description,product_type,origin,price_mga,compare_at_price_mga,discount_percent,currency,cover_image_url&status=eq.published&order=name.asc",
      ),
    ]);

    return { configured: true, categories, products, error: null };
  } catch (error) {
    console.error("Catalogue load failed", error);
    return { configured: true, categories: [], products: [], error: "unavailable" };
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
