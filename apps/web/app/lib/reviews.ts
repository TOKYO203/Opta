export type Review = { id: string; productId: string; userId: string | null; userName: string; rating: number; comment: string | null; createdAt: string };
type ReviewsEnv = { SUPABASE_URL?: string; SUPABASE_ANON_KEY?: string };
function config(env: unknown) {
  const e = env as ReviewsEnv;
  if (!e.SUPABASE_URL || !e.SUPABASE_ANON_KEY) return null;
  try {
    const u = new URL(e.SUPABASE_URL);
    return u.protocol === "https:" && u.hostname.endsWith(".supabase.co")
      ? { url: u.origin, key: e.SUPABASE_ANON_KEY }
      : null;
  } catch { return null; }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function getReviews(env: unknown, productId: string): Promise<Review[]> {
  const c = config(env);
  if (!c || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(productId)) return [];
  try {
    // Never expose the review author's internal auth UUID in public catalogue responses.
    const r = await fetch(`${c.url}/rest/v1/product_reviews?product_id=eq.${encodeURIComponent(productId)}&select=id,product_id,user_name,rating,comment,created_at&order=created_at.desc&limit=100`, {
      headers: { apikey: c.key, Authorization: `Bearer ${c.key}`, Accept: "application/json" },
    });
    if (!r.ok) return [];
    const rows: unknown = await r.json();
    if (!Array.isArray(rows)) return [];
    return rows.filter(isRecord).flatMap((x): Review[] => {
      if (typeof x.id !== "string" || typeof x.product_id !== "string" ||
          typeof x.user_name !== "string" || !Number.isInteger(x.rating) ||
          (x.rating as number) < 1 || (x.rating as number) > 5 ||
          typeof x.created_at !== "string") return [];
      return [{
        id: x.id,
        productId: x.product_id,
        userId: null,
        userName: x.user_name.slice(0, 80),
        rating: x.rating as number,
        comment: typeof x.comment === "string" ? x.comment.slice(0, 2000) : null,
        createdAt: x.created_at,
      }];
    });
  } catch { return []; }
}

export async function submitReview(_env: unknown, _review: { productId: string; userId: string | null; userName: string; rating: number; comment: string }): Promise<{ ok: false; error: string }> {
  return { ok: false, error: "La publication des avis est temporairement suspendue jusqu'à l'activation de la vérification d'achat et de l'authentification." };
}

export function averageRating(reviews: Review[]): number {
  const validRatings = reviews.map((review) => review.rating).filter((rating) => Number.isInteger(rating) && rating >= 1 && rating <= 5);
  return validRatings.length ? Math.round(validRatings.reduce((a, rating) => a + rating, 0) / validRatings.length * 10) / 10 : 0;
}
