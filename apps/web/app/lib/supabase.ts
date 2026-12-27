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
  currency: string;
  cover_image_url: string | null;
  published_at: string | null;
};

export function getSupabaseConfig(env: unknown): { url: string; anonKey: string } | null {
  const runtimeEnv = env as CatalogueEnv;
  const url = runtimeEnv.SUPABASE_URL?.trim();
  const anonKey = runtimeEnv.SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) return null;
  return { url: url.replace(/\/+$/, ""), anonKey };
}

async function selectRows<T>(config: { url: string; anonKey: string }, table: string, query: string): Promise<T[]> {
  try {
    const response = await fetch(`${config.url}/rest/v1/${table}?${query}`, {
      headers: {
        apikey: config.anonKey,
        Authorization: `Bearer ${config.anonKey}`,
        Accept: "application/json",
      },
    });
    if (!response.ok) return [];
    const data = await response.json();
    return Array.isArray(data) ? (data as T[]) : [];
  } catch {
    return [];
  }
}

export async function loadCatalogue(env: unknown): Promise<{
  configured: boolean;
  categories: CatalogueCategory[];
  products: CatalogueProduct[];
}> {
  const config = getSupabaseConfig(env);
  if (!config) {
    return { configured: false, categories: [], products: [] };
  }

  const [categories, products] = await Promise.all([
    selectRows<CatalogueCategory>(
      config,
      "categories",
      "select=id,name,slug,description,sort_order&is_active=eq.true&order=sort_order.asc",
    ),
    selectRows<CatalogueProduct>(
      config,
      "products",
      "select=id,category_id,name,slug,short_description,description,product_type,origin,price_mga,currency,cover_image_url,published_at&status=eq.published&order=published_at.desc",
    ),
  ]);

  return { configured: true, categories, products };
}
