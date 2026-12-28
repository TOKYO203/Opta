export type Review = { id: string; productId: string; userId: string | null; userName: string; rating: number; comment: string | null; createdAt: string };
type ReviewsEnv = { SUPABASE_URL?: string; SUPABASE_ANON_KEY?: string };
function config(env: unknown) { const e = env as ReviewsEnv; if (!e.SUPABASE_URL || !e.SUPABASE_ANON_KEY) return null; try { const u = new URL(e.SUPABASE_URL); return u.protocol === "https:" ? { url: u.origin, key: e.SUPABASE_ANON_KEY } : null; } catch { return null; } }
export async function getReviews(env: unknown, productId: string): Promise<Review[]> {
  const c = config(env); if (!c || !/^[0-9a-f-]{36}$/i.test(productId)) return [];
  try {
    const r = await fetch(`${c.url}/rest/v1/product_reviews?product_id=eq.${encodeURIComponent(productId)}&select=id,product_id,user_id,user_name,rating,comment,created_at&order=created_at.desc`, { headers: { apikey: c.key, Authorization: `Bearer ${c.key}`, Accept: "application/json" } });
    if (!r.ok) return [];
    const rows = await r.json() as any[];
    return Array.isArray(rows) ? rows.map(x => ({ id: x.id, productId: x.product_id, userId: x.user_id, userName: x.user_name, rating: x.rating, comment: x.comment, createdAt: x.created_at })) : [];
  } catch { return []; }
}
export async function submitReview(_env: unknown, _review: { productId: string; userId: string | null; userName: string; rating: number; comment: string }): Promise<{ ok: false; error: string }> {
  return { ok: false, error: "La publication des avis est temporairement suspendue jusqu'à l'activation de la vérification d'achat et de l'authentification." };
}
export function averageRating(reviews: Review[]): number { return reviews.length ? Math.round(reviews.reduce((a, r) => a + r.rating, 0) / reviews.length * 10) / 10 : 0; }
