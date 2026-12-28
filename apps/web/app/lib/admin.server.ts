import { redirect } from "react-router";
import type { AuthUser } from "./auth";
import { resolveAuthUser, sameOrigin } from "./auth";
import { getProfile } from "./profiles";
import { getSupabaseConfig } from "./supabase";
import type { UserProfile } from "./admin-types";

export type AdminContext = {
  user: AuthUser;
  profile: UserProfile;
  accessToken: string;
  config: { url: string; anonKey: string };
  headers: Headers;
};

function headersFromCookies(cookies: string[]): Headers {
  const headers = new Headers();
  for (const cookie of cookies) headers.append("Set-Cookie", cookie);
  return headers;
}

export async function requireAdmin(
  env: unknown,
  request: Request,
): Promise<AdminContext | Response> {
  const resolved = await resolveAuthUser(env, request);
  const headers = headersFromCookies(resolved.setCookieHeaders);
  if (!resolved.user || !resolved.accessToken) {
    return redirect("/connexion", { headers });
  }

  const profile = await getProfile(env, resolved.accessToken, resolved.user.id);
  if (!profile || profile.role !== "admin") {
    return redirect("/compte", { headers });
  }

  const config = getSupabaseConfig(env);
  if (!config) return redirect("/compte", { headers });

  return {
    user: resolved.user,
    profile,
    accessToken: resolved.accessToken,
    config,
    headers,
  };
}

export async function requireAdminAction(
  env: unknown,
  request: Request,
): Promise<AdminContext | Response> {
  if (!sameOrigin(request)) {
    return new Response("Requête refusée.", { status: 403 });
  }
  return requireAdmin(env, request);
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

export async function adminSelect<T>(
  ctx: AdminContext,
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
    throw new Error(`Admin select failed for ${table}: ${await readErrorMessage(response)}`);
  }
  const payload: unknown = await response.json();
  if (!Array.isArray(payload)) {
    throw new Error(`Admin select returned a non-array payload for ${table}`);
  }
  return payload as T[];
}

export async function adminRpc<T>(
  ctx: AdminContext,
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
    throw new Error(`Admin RPC ${functionName} failed: ${await readErrorMessage(response)}`);
  }
  if (response.status === 204) return undefined as T;
  const text = await response.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

export function friendlyAdminError(error: unknown): string {
  const message = error instanceof Error ? error.message : "";
  if (/duplicate key|unique constraint/i.test(message)) {
    return "Cette valeur est déjà utilisée.";
  }
  if (/permission|row-level security|42501|admin permission required/i.test(message)) {
    return "Action non autorisée.";
  }
  if (/jwt|token|session/i.test(message)) {
    return "Votre session a expiré. Reconnectez-vous.";
  }
  return message || "Une erreur est survenue.";
}
