import { data } from "react-router";
import { cloudflareContext } from "../lib/cloudflare-context";
import { getSupabaseConfig } from "../lib/supabase";
import { resolveAuthUser } from "../lib/auth";
import type { Route } from "./+types/delivery-position-api";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function loader({ context, params, request }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  const { user, accessToken, setCookieHeaders } = await resolveAuthUser(env, request);
  const headers = new Headers();
  for (const cookie of setCookieHeaders) headers.append("Set-Cookie", cookie);
  headers.set("Cache-Control", "no-store");

  if (!user || !accessToken) {
    return data({ error: "Connexion requise." }, { status: 401, headers });
  }

  const orderId = params.orderId ?? "";
  if (!UUID_PATTERN.test(orderId)) {
    return data({ error: "Commande invalide." }, { status: 404, headers });
  }

  const config = getSupabaseConfig(env);
  if (!config) {
    return data({ error: "Suivi indisponible." }, { status: 503, headers });
  }

  try {
    const response = await fetch(`${config.url}/rest/v1/rpc/customer_get_order_position`, {
      method: "POST",
      headers: {
        apikey: config.anonKey,
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ p_order_id: orderId }),
      cache: "no-store",
    });
    if (!response.ok) {
      return data({ error: "Suivi indisponible." }, { status: response.status, headers });
    }
    const payload = await response.json();
    if (!Array.isArray(payload) || payload.length !== 1) {
      return data({ error: "Position indisponible." }, { status: 404, headers });
    }
    const position = payload[0];
    if (!position || typeof position !== "object") {
      return data({ error: "Position indisponible." }, { status: 404, headers });
    }
    return data(position, { headers });
  } catch {
    return data({ error: "Suivi indisponible." }, { status: 503, headers });
  }
}
