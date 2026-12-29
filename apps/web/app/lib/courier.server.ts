import { redirect } from "react-router";
import type { AuthUser } from "./auth";
import { resolveAuthUser, sameOrigin } from "./auth";
import { getProfile } from "./profiles";
import { getSupabaseConfig } from "./supabase";
import type { UserProfile } from "./admin-types";

export type CourierApplicationRecord = {
  id: string;
  reference: string;
  full_name: string;
  phone: string;
  email: string | null;
  transport: string;
  zones: string;
  availability: string;
  experience: string | null;
  pilot_zone: string;
  status: string;
  applicant_user_id: string | null;
  created_at: string;
  updated_at: string;
};

export type CourierMissionItem = {
  title: string;
  quantity: number;
  unit_price_mga: number | string;
};

export type CourierMission = {
  mission_id: string;
  mission_status: string;
  order_id: string;
  order_reference: string;
  order_status: string;
  customer_name: string;
  customer_phone: string;
  delivery_address: string;
  pilot_zone: string;
  total_mga: number | string;
  payment_method: string;
  cod_collected_mga: number | string | null;
  assigned_at: string | null;
  completed_at: string | null;
  mission_created_at: string;
  items: CourierMissionItem[];
};

export type CourierContext = {
  user: AuthUser;
  profile: UserProfile;
  application: CourierApplicationRecord;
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

async function selectRows<T>(
  config: { url: string; anonKey: string },
  accessToken: string,
  table: string,
  params: Record<string, string | undefined>,
): Promise<T[]> {
  const url = new URL(`/rest/v1/${table}`, config.url);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) url.searchParams.set(key, value);
  }
  const response = await fetch(url, {
    headers: {
      apikey: config.anonKey,
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/json",
    },
  });
  if (!response.ok) {
    throw new Error(`Courier select failed for ${table}: ${await readErrorMessage(response)}`);
  }
  const payload: unknown = await response.json();
  if (!Array.isArray(payload)) {
    throw new Error(`Courier select returned a non-array payload for ${table}`);
  }
  return payload as T[];
}

export async function requireCourier(
  env: unknown,
  request: Request,
): Promise<CourierContext | Response> {
  const resolved = await resolveAuthUser(env, request);
  const headers = headersFromCookies(resolved.setCookieHeaders);
  const url = new URL(request.url);
  const returnTo = `${url.pathname}${url.search}`;
  if (!resolved.user || !resolved.accessToken) {
    return redirect(`/connexion?redirect=${encodeURIComponent(returnTo)}`, { headers });
  }

  const profile = await getProfile(env, resolved.accessToken, resolved.user.id);
  if (!profile || profile.role !== "courier" || !profile.courier_application_id) {
    return redirect("/compte", { headers });
  }

  const config = getSupabaseConfig(env);
  if (!config) return redirect("/compte", { headers });

  const rows = await selectRows<CourierApplicationRecord>(
    config,
    resolved.accessToken,
    "courier_applications",
    {
      select:
        "id,reference,full_name,phone,email,transport,zones,availability,experience,pilot_zone,status,applicant_user_id,created_at,updated_at",
      id: `eq.${profile.courier_application_id}`,
      status: "eq.approved",
      limit: "1",
    },
  ).catch(() => []);
  const application = rows[0];
  if (!application) return redirect("/compte", { headers });

  return {
    user: resolved.user,
    profile,
    application,
    accessToken: resolved.accessToken,
    config,
    headers,
  };
}

export async function requireCourierAction(
  env: unknown,
  request: Request,
): Promise<CourierContext | Response> {
  if (!sameOrigin(request)) {
    return new Response("Requête refusée.", { status: 403 });
  }
  return requireCourier(env, request);
}

export async function courierSelect<T>(
  ctx: CourierContext,
  table: string,
  params: Record<string, string | undefined> = {},
): Promise<T[]> {
  return selectRows<T>(ctx.config, ctx.accessToken, table, params);
}

export async function courierRpc<T>(
  ctx: CourierContext,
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
    throw new Error(`Courier RPC ${functionName} failed: ${await readErrorMessage(response)}`);
  }
  if (response.status === 204) return undefined as T;
  const text = await response.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

export function friendlyCourierError(error: unknown): string {
  const message = error instanceof Error ? error.message : "";
  if (/mission not found/i.test(message)) {
    return "Mission introuvable ou non autorisée.";
  }
  if (/invalid mission status transition/i.test(message)) {
    return "Cette transition de statut de mission n'est pas autorisée.";
  }
  if (/order is not ready for delivery/i.test(message)) {
    return "La commande n'est pas prête pour la livraison.";
  }
  if (/order is not out for delivery/i.test(message)) {
    return "La commande n'est pas en cours de livraison.";
  }
  if (/courier access required|permission|row-level security|42501/i.test(message)) {
    return "Action non autorisée.";
  }
  if (/session|jwt|token/i.test(message)) {
    return "Votre session a expiré. Reconnectez-vous.";
  }
  if (/invalid courier profile/i.test(message)) {
    return "Vérifiez les informations de votre profil.";
  }
  if (/courier profile not found/i.test(message)) {
    return "Profil livreur introuvable.";
  }
  return "Une erreur est survenue. Réessayez dans quelques instants.";
}
