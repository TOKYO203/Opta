import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || "https://qnozqojflnbrbzphcbvb.supabase.co";
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpvcB9Q paramount eyJhbGciOiJIUzI1NiJ9";

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
    detectSessionInUrl: false,
  },
});

export type AuthUser = {
  id: string;
  email: string;
  userMetadata?: {
    display_name?: string;
  };
};

export type AuthSession = {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
};

type AuthEnv = {
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
};

export function getSupabaseAuthConfig(env: unknown): { url: string; anonKey: string } | null {
  const runtimeEnv = env as AuthEnv;
  const url = runtimeEnv.SUPABASE_URL?.trim();
  const anonKey = runtimeEnv.SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) return null;
  return { url: url.replace(/\/+$/, ""), anonKey };
}

export async function signUp(
  env: unknown,
  email: string,
  password: string,
  displayName?: string,
): Promise<{ ok: true; user: AuthUser } | { ok: false; error: string }> {
  const config = getSupabaseAuthConfig(env);
  if (!config) {
    return { ok: false, error: "Service d'authentification non configuré." };
  }

  try {
    const body = JSON.stringify({
      email,
      password,
      data: { display_name: displayName },
    });

    const res = await fetch(`${config.url}/auth/v1/signup`, {
      method: "POST",
      headers: {
        apikey: config.anonKey,
        "content-type": "application/json",
      },
      body,
    });

    const data = (await res.json()) as
      | { error_description?: string; msg?: string; user: AuthUser }
      | undefined;

    if (!res.ok) {
      const msg = data?.error_description || data?.msg || "Échec de l'inscription.";
      return { ok: false, error: msg as string };
    }

    if (!data?.user?.id) {
      return { ok: false, error: "Inscription réussie mais utilisateur non créé." };
    }

    return {
      ok: true,
      user: {
        id: data.user.id,
        email: data.user.email,
        userMetadata: data.user.userMetadata,
      },
    };
  } catch {
    return { ok: false, error: "Erreur réseau. Réessayez." };
  }
}

export async function signIn(
  env: unknown,
  email: string,
  password: string,
): Promise<{ ok: true; session: AuthSession } | { ok: false; error: string }> {
  const config = getSupabaseAuthConfig(env);
  if (!config) {
    return { ok: false, error: "Service d'authentification non configuré." };
  }

  try {
    const body = JSON.stringify({ email, password });

    const res = await fetch(`${config.url}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: {
        apikey: config.anonKey,
        "content-type": "application/json",
      },
      body,
    });

    const data = (await res.json()) as
      | {
          access_token?: string;
          refresh_token?: string;
          user: AuthUser;
          error_description?: string;
          msg?: string;
        }
      | undefined;

    if (!res.ok) {
      const msg = data?.error_description || data?.msg || "Identifiants invalides.";
      return { ok: false, error: msg as string };
    }

    const accessToken = data?.access_token;

    if (!accessToken) {
      return { ok: false, error: "Connexion réussie mais jeton manquant." };
    }

    const user = data?.user ?? {
      id: "",
      email: "",
      userMetadata: {},
    };

    return {
      ok: true,
      session: {
        accessToken,
        refreshToken: data?.refresh_token ?? "",
        user: {
          id: user.id,
          email: user.email,
          userMetadata: user.userMetadata,
        },
      },
    };
  } catch {
    return { ok: false, error: "Erreur réseau. Réessayez." };
  }
}

export async function signOut(
  env: unknown,
  accessToken: string,
): Promise<{ ok: boolean }> {
  const config = getSupabaseAuthConfig(env);
  if (!config) return { ok: false };

  try {
    await fetch(`${config.url}/auth/v1/logout`, {
      method: "POST",
      headers: {
        apikey: config.anonKey,
        Authorization: `Bearer ${accessToken}`,
      },
    });
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

export async function getUser(
  env: unknown,
  accessToken: string,
): Promise<AuthUser | null> {
  const config = getSupabaseAuthConfig(env);
  if (!config) return null;

  try {
    const res = await fetch(`${config.url}/auth/v1/user`, {
      headers: {
        apikey: config.anonKey,
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!res.ok) return null;

    const data = (await res.json()) as
      | { id: string; email: string; user_metadata?: { display_name?: string } }
      | null;

    if (!data?.id) return null;

    return {
      id: data.id,
      email: data.email,
      userMetadata: data.user_metadata,
    };
  } catch {
    return null;
  }
}

export function getAuthCookies(request: Request): { accessToken?: string; refreshToken?: string } {
  const cookie = request.headers.get("cookie") || "";
  const cookies: Record<string, string> = {};
  for (const part of cookie.split(";")) {
    const [key, ...value] = part.trim().split("=");
    if (key) cookies[key] = decodeURIComponent(value.join("="));
  }
  return {
    accessToken: cookies["opta_access_token"],
    refreshToken: cookies["opta_refresh_token"],
  };
}

export function setAuthCookies(
  session: AuthSession,
): [string, string] {
  const accessCookie =
    `opta_access_token=${encodeURIComponent(session.accessToken)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=3600`;
  const refreshCookie =
    `opta_refresh_token=${encodeURIComponent(session.refreshToken)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000`;
  return [accessCookie, refreshCookie];
}

export function clearAuthCookies(): [string, string] {
  const accessCookie = "opta_access_token=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0";
  const refreshCookie = "opta_refresh_token=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0";
  return [accessCookie, refreshCookie];
}
