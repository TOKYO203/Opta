import { redirect } from "react-router";
import type { AuthUser } from "./auth";
import { resolveAuthUser, sameOrigin } from "./auth";
import { getProfile } from "./profiles";
import { getSupabaseConfig } from "./supabase";
import type { UserProfile } from "./admin-types";

export type SellerContext = {
  user: AuthUser;
  profile: UserProfile;
  sellerProfileId: string;
  accessToken: string;
  config: { url: string; anonKey: string };
  headers: Headers;
};

function headersFromCookies(cookies: string[]): Headers {
  const headers = new Headers();
  for (const cookie of cookies) headers.append("Set-Cookie", cookie);
  return headers;
}

async function readErrorMessage(response: Response): Promise<string> {
  try {
    const payload = (await response.json()) as { message?: unknown };
    if (typeof payload.message === "string" && payload.message.trim()) {
      return payload.message;
    }
  } catch {
    // Fall through to the HTTP status.
  }
  return `HTTP ${response.status}`;
}

export async function sellerSelect<T>(
  ctx: SellerContext,
  table: string,
  params: Record<string, string | undefined> = {},
): Promise<T[]> {
  const url = new URL(`/rest/v1/${table}`, ctx.config.url);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) url.searchParams.set(key, value);
  }

  const response = await fetch(url, {
    headers: {
      apikey: ctx.config.anonKey,
      Authorization: `Bearer ${ctx.accessToken}`,
      Accept: "application/json",
    },
  });
  if (!response.ok) {
    throw new Error(`Seller select failed for ${table}: ${await readErrorMessage(response)}`);
  }
  const payload: unknown = await response.json();
  if (!Array.isArray(payload)) {
    throw new Error(`Seller select returned a non-array payload for ${table}`);
  }
  return payload as T[];
}

export async function sellerRpc<T>(
  ctx: SellerContext,
  functionName: string,
  args: Record<string, unknown>,
): Promise<T> {
  const response = await fetch(`${ctx.config.url}/rest/v1/rpc/${functionName}`, {
    method: "POST",
    headers: {
      apikey: ctx.config.anonKey,
      Authorization: `Bearer ${ctx.accessToken}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(args),
  });
  if (!response.ok) {
    throw new Error(`Seller RPC ${functionName} failed: ${await readErrorMessage(response)}`);
  }
  if (response.status === 204) return undefined as T;
  const text = await response.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

export async function requireSeller(
  env: unknown,
  request: Request,
): Promise<SellerContext | Response> {
  const resolved = await resolveAuthUser(env, request);
  const headers = headersFromCookies(resolved.setCookieHeaders);
  const url = new URL(request.url);
  const returnTo = `${url.pathname}${url.search}`;

  if (!resolved.user || !resolved.accessToken) {
    return redirect(`/connexion?redirect=${encodeURIComponent(returnTo)}`, { headers });
  }

  const profile = await getProfile(env, resolved.accessToken, resolved.user.id);
  if (!profile || profile.role !== "seller" || !profile.seller_profile_id) {
    return redirect("/compte", { headers });
  }

  const config = getSupabaseConfig(env);
  if (!config) return redirect("/compte", { headers });

  const ctx: SellerContext = {
    user: resolved.user,
    profile,
    sellerProfileId: profile.seller_profile_id,
    accessToken: resolved.accessToken,
    config,
    headers,
  };

  const sellerProfiles = await sellerSelect<{ status: string }>(ctx, "seller_profiles", {
    select: "status",
    id: `eq.${profile.seller_profile_id}`,
    limit: "1",
  }).catch(() => []);
  if (sellerProfiles[0]?.status !== "active") {
    return redirect("/compte", { headers });
  }

  return ctx;
}

export async function requireSellerAction(
  env: unknown,
  request: Request,
): Promise<SellerContext | Response> {
  if (!sameOrigin(request)) {
    return new Response("Requête refusée.", { status: 403 });
  }
  return requireSeller(env, request);
}

export function friendlySellerError(error: unknown): string {
  const message = error instanceof Error ? error.message : "";
  if (/permission|row-level security|42501|seller access required|admin permission required/i.test(message)) {
    return "Action non autorisée.";
  }
  if (/jwt|token|session/i.test(message)) {
    return "Votre session a expiré. Reconnectez-vous.";
  }
  if (/submission not found/i.test(message)) {
    return "Ce brouillon est introuvable ou ne vous appartient pas.";
  }
  if (/invalid seller profile details/i.test(message)) {
    return "Vérifiez les informations de votre profil.";
  }
  if (/invalid product submission/i.test(message)) {
    return "Vérifiez les informations du produit (titre, catégorie, prix et stock).";
  }
  if (/at least one photo|invalid submission image|too many submission images/i.test(message)) {
    return "Ajoutez au moins une photo valide (10 photos maximum).";
  }
  if (/drafts or submissions needing changes|needs_changes/i.test(message)) {
    return "Ce produit ne peut plus être modifié depuis cet écran.";
  }
  return "Une erreur est survenue. Réessayez dans quelques instants.";
}
