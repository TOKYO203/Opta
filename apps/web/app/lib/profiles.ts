import { getSupabaseAuthConfig } from "./auth.ts";
import type { ProfileRole, UserProfile } from "./admin-types";

const ROLES: ProfileRole[] = ["customer", "seller", "courier", "admin"];

function isProfileRole(value: unknown): value is ProfileRole {
  return typeof value === "string" && ROLES.includes(value as ProfileRole);
}

function optionalString(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

export async function getProfile(
  env: unknown,
  accessToken: string,
  userId: string,
): Promise<UserProfile | null> {
  const config = getSupabaseAuthConfig(env);
  if (!config || !accessToken || !userId) return null;

  try {
    const query = new URLSearchParams({
      id: `eq.${userId}`,
      select: "id,email,display_name,role,seller_profile_id,courier_application_id,created_at,updated_at",
      limit: "1",
    });
    const response = await fetch(`${config.url}/rest/v1/profiles?${query.toString()}`, {
      headers: {
        apikey: config.anonKey,
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
    });
    if (!response.ok) return null;
    const payload: unknown = await response.json();
    if (!Array.isArray(payload) || payload.length === 0) return null;
    const row = payload[0] as Record<string, unknown>;
    if (typeof row.id !== "string" || !isProfileRole(row.role)) return null;
    return {
      id: row.id,
      email: optionalString(row.email),
      display_name: optionalString(row.display_name),
      role: row.role,
      seller_profile_id: optionalString(row.seller_profile_id),
      courier_application_id: optionalString(row.courier_application_id),
      created_at: String(row.created_at ?? ""),
      updated_at: String(row.updated_at ?? ""),
    };
  } catch {
    return null;
  }
}
