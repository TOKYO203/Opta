export type Review = {
  id: string;
  productId: string;
  userId: string | null;
  userName: string;
  rating: number;
  comment: string | null;
  createdAt: string;
};

type ReviewsEnv = {
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
};

export function getSupabaseConfig(env: unknown): { url: string; anonKey: string } | null {
  const runtimeEnv = env as ReviewsEnv;
  const url = runtimeEnv.SUPABASE_URL?.trim();
  const anonKey = runtimeEnv.SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) return null;
  return { url: url.replace(/\/+$/, ""), anonKey };
}

export async function getReviews(
  env: unknown,
  productId: string,
): Promise<Review[]> {
  const config = getSupabaseConfig(env);
  if (!config) return [];

  try {
    const res = await fetch(
      `${config.url}/rest/v1/product_reviews?product_id=eq.${productId}&select=*&order=created_at.desc`,
      {
        headers: {
          apikey: config.anonKey,
          Authorization: `Bearer ${config.anonKey}`,
          Accept: "application/json",
        },
      },
    );
    if (!res.ok) return [];
    const data = await res.json();
    if (!Array.isArray(data)) return [];
    return data.map((r: any) => ({
      id: r.id,
      productId: r.product_id,
      userId: r.user_id,
      userName: r.user_name,
      rating: r.rating,
      comment: r.comment,
      createdAt: r.created_at,
    }));
  } catch {
    return [];
  }
}

export async function submitReview(
  env: unknown,
  review: {
    productId: string;
    userId: string | null;
    userName: string;
    rating: number;
    comment: string;
  },
): Promise<{ ok: true } | { ok: false; error: string }> {
  const config = getSupabaseConfig(env);
  if (!config) {
    return { ok: false, error: "Service de revue non configuré." };
  }

  try {
    const res = await fetch(`${config.url}/rest/v1/product_reviews`, {
      method: "POST",
      headers: {
        apikey: config.anonKey,
        Authorization: `Bearer ${config.anonKey}`,
        "content-type": "application/json",
        prefer: "return=minimal",
      },
      body: JSON.stringify({
        product_id: review.productId,
        user_id: review.userId,
        user_name: review.userName,
        rating: review.rating,
        comment: review.comment,
      }),
    });

    if (!res.ok) {
      return { ok: false, error: "La revue n'a pas pu être enregistrée." };
    }

    return { ok: true };
  } catch {
    return { ok: false, error: "Erreur réseau. Réessayez." };
  }
}

export function averageRating(reviews: Review[]): number {
  if (reviews.length === 0) return 0;
  const sum = reviews.reduce((acc, r) => acc + r.rating, 0);
  return Math.round((sum / reviews.length) * 10) / 10;
}
