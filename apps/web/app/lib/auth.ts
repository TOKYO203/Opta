export type AuthUser = {
  id: string;
  email: string;
  userMetadata?: { display_name?: string };
  appMetadata?: { role?: string; seller_profile_id?: string };
};

export type AuthSession = {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user: AuthUser;
};

type AuthEnv = { SUPABASE_URL?: string; SUPABASE_ANON_KEY?: string };

export function getSupabaseAuthConfig(env: unknown): { url: string; anonKey: string } | null {
  const runtimeEnv = env as AuthEnv;
  const url = runtimeEnv.SUPABASE_URL?.trim();
  const anonKey = runtimeEnv.SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" || !parsed.hostname.endsWith(".supabase.co")) return null;
    return { url: parsed.origin, anonKey };
  } catch {
    return null;
  }
}

export function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return request.method === "GET" || request.method === "HEAD";
  try { return new URL(origin).origin === new URL(request.url).origin; } catch { return false; }
}

export function safeInternalRedirect(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const target = value.trim();
  if (!target || !target.startsWith("/") || target.startsWith("//") || target.includes("\\")) {
    return null;
  }
  if (/[\u0000-\u001f\u007f]/.test(target)) return null;
  try {
    const base = "https://opta.local";
    const url = new URL(target, base);
    if (url.origin !== base) return null;
    if (url.pathname === "/connexion" || url.pathname === "/inscription") return null;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return null;
  }
}

export async function signUp(env: unknown, email: string, password: string, displayName?: string): Promise<{ ok: true; user: AuthUser } | { ok: false; error: string }> {
  const config = getSupabaseAuthConfig(env);
  if (!config) return { ok: false, error: "Service d'authentification non configuré." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8 || password.length > 128) {
    return { ok: false, error: "Email ou mot de passe invalide (8 caractères minimum)." };
  }
  try {
    const res = await fetch(`${config.url}/auth/v1/signup`, {
      method: "POST",
      headers: { apikey: config.anonKey, "content-type": "application/json" },
      body: JSON.stringify({ email, password, data: { display_name: displayName?.slice(0, 100) } }),
    });
    const data = await res.json() as any;
    if (!res.ok || !data?.user?.id) return { ok: false, error: data?.msg || data?.message || "Échec de l'inscription." };
    return { ok: true, user: { id: data.user.id, email: data.user.email, userMetadata: data.user.user_metadata } };
  } catch { return { ok: false, error: "Erreur réseau. Réessayez." }; }
}

export async function signIn(env: unknown, email: string, password: string): Promise<{ ok: true; session: AuthSession } | { ok: false; error: string }> {
  const config = getSupabaseAuthConfig(env);
  if (!config) return { ok: false, error: "Service d'authentification non configuré." };
  if (!email || !password || password.length > 128) return { ok: false, error: "Identifiants invalides." };
  try {
    const res = await fetch(`${config.url}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: { apikey: config.anonKey, "content-type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json() as any;
    if (!res.ok || !data?.access_token || !data?.refresh_token || !data?.user?.id) {
      return { ok: false, error: data?.error_description || data?.msg || "Identifiants invalides." };
    }
    return { ok: true, session: {
      accessToken: data.access_token, refreshToken: data.refresh_token,
      expiresIn: Number(data.expires_in) || 3600,
      user: { id: data.user.id, email: data.user.email, userMetadata: data.user.user_metadata, appMetadata: data.user.app_metadata },
    }};
  } catch { return { ok: false, error: "Erreur réseau. Réessayez." }; }
}

export async function refreshSession(env: unknown, refreshToken: string): Promise<AuthSession | null> {
  const config = getSupabaseAuthConfig(env);
  if (!config || !refreshToken) return null;
  try {
    const res = await fetch(`${config.url}/auth/v1/token?grant_type=refresh_token`, {
      method: "POST", headers: { apikey: config.anonKey, "content-type": "application/json" },
      body: JSON.stringify({ refresh_token: refreshToken }),
    });
    if (!res.ok) return null;
    const data = await res.json() as any;
    if (!data?.access_token || !data?.refresh_token || !data?.user?.id) return null;
    return { accessToken: data.access_token, refreshToken: data.refresh_token, expiresIn: Number(data.expires_in) || 3600,
      user: { id: data.user.id, email: data.user.email, userMetadata: data.user.user_metadata, appMetadata: data.user.app_metadata } };
  } catch { return null; }
}

/**
 * Request a Supabase password-recovery email. The public response stays
 * generic on purpose so callers cannot enumerate accounts. The redirect
 * target is the reset route; callers must still handle the Site URL fallback
 * when Supabase's redirect allow list does not include that target.
 */
export async function requestPasswordRecovery(
  env: unknown,
  email: string,
  redirectTo: string,
): Promise<void> {
  const config = getSupabaseAuthConfig(env);
  if (!config) return;
  try {
    await fetch(`${config.url}/auth/v1/recover`, {
      method: "POST",
      headers: {
        apikey: config.anonKey,
        Authorization: `Bearer ${config.anonKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({ email, redirect_to: redirectTo }),
    });
  } catch {
    // Keep the public response generic to avoid account enumeration.
  }
}

/**
 * Complete an invite or password-recovery flow. The access and refresh tokens
 * come from the URL fragment generated by Supabase Auth and are exchanged for
 * the new password only after the token has been verified by Supabase.
 * The PUT /auth/v1/user call is the REST equivalent of
 * supabase.auth.updateUser({ password }).
 */
export async function setPasswordWithSession(
  env: unknown,
  accessToken: string,
  refreshToken: string,
  password: string,
): Promise<{ ok: true; session: AuthSession } | { ok: false; error: string }> {
  const config = getSupabaseAuthConfig(env);
  if (!config) return { ok: false, error: "Service d'authentification non configuré." };
  if (!accessToken || !refreshToken) {
    return { ok: false, error: "Le lien est invalide ou expiré. Demandez un nouveau lien." };
  }
  if (password.length < 8 || password.length > 128) {
    return { ok: false, error: "Le mot de passe doit contenir entre 8 et 128 caractères." };
  }
  try {
    const res = await fetch(`${config.url}/auth/v1/user`, {
      method: "PUT",
      headers: {
        apikey: config.anonKey,
        Authorization: `Bearer ${accessToken}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({ password }),
    });
    const data = await res.json() as any;
    if (!res.ok || !data?.id) {
      const message = res.status === 422 && typeof data?.msg === "string" && data.msg.trim()
        ? data.msg
        : "Le lien est invalide ou expiré. Demandez un nouveau lien.";
      return { ok: false, error: message };
    }
    return {
      ok: true,
      session: {
        accessToken,
        refreshToken,
        expiresIn: 3600,
        user: {
          id: data.id,
          email: data.email,
          userMetadata: data.user_metadata,
          appMetadata: data.app_metadata,
        },
      },
    };
  } catch {
    return { ok: false, error: "Erreur réseau. Réessayez." };
  }
}

export async function signOut(env: unknown, accessToken: string): Promise<{ ok: boolean }> {
  const config = getSupabaseAuthConfig(env);
  if (!config || !accessToken) return { ok: false };
  try {
    const res = await fetch(`${config.url}/auth/v1/logout`, { method: "POST", headers: { apikey: config.anonKey, Authorization: `Bearer ${accessToken}` } });
    return { ok: res.ok };
  } catch { return { ok: false }; }
}

/**
 * Revoke the current server-side session, rotating an expired access token
 * first when a valid refresh token is present. Cookies are cleared by the
 * caller after this operation returns.
 */
export async function revokeCurrentSession(
  env: unknown,
  request: Request,
): Promise<{ revoked: boolean }> {
  const resolved = await resolveAuthUser(env, request);
  if (!resolved.accessToken) return { revoked: false };
  const result = await signOut(env, resolved.accessToken);
  return { revoked: result.ok };
}

export async function getUser(env: unknown, accessToken: string): Promise<AuthUser | null> {
  const config = getSupabaseAuthConfig(env);
  if (!config || !accessToken) return null;
  try {
    const res = await fetch(`${config.url}/auth/v1/user`, { headers: { apikey: config.anonKey, Authorization: `Bearer ${accessToken}` } });
    if (!res.ok) return null;
    const data = await res.json() as any;
    if (!data?.id) return null;
    return { id: data.id, email: data.email, userMetadata: data.user_metadata, appMetadata: data.app_metadata };
  } catch { return null; }
}

export function getAuthCookies(request: Request): { accessToken?: string; refreshToken?: string } {
  const cookies: Record<string, string> = {};
  for (const part of (request.headers.get("cookie") || "").split(";")) {
    const index = part.indexOf("=");
    if (index < 1) continue;
    const key = part.slice(0, index).trim();
    try { cookies[key] = decodeURIComponent(part.slice(index + 1).trim()); } catch { /* ignore malformed cookie */ }
  }
  return { accessToken: cookies.opta_access_token, refreshToken: cookies.opta_refresh_token };
}

/**
 * UI-only hint. It lets the client header render the right navigation links,
 * but it is never used for authorization. All protected loaders and actions
 * continue to verify the HttpOnly session cookies on the server.
 */
export function sessionHintCookieForRole(role: string | null | undefined): string {
  const hint = role === "admin" || role === "seller" || role === "courier" ? role : "user";
  return `opta_session_hint=${hint}; Path=/; SameSite=Lax; Max-Age=2592000; Secure`;
}

function sessionHintCookie(session: AuthSession, roleOverride?: string | null): string {
  const role = roleOverride === undefined ? session.user.appMetadata?.role : roleOverride;
  return sessionHintCookieForRole(role);
}

export function setAuthCookies(session: AuthSession, roleOverride?: string | null): [string, string, string] {
  const secure = "; Secure";
  return [
    `opta_access_token=${encodeURIComponent(session.accessToken)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${Math.min(Math.max(session.expiresIn, 60), 3600)}${secure}`,
    `opta_refresh_token=${encodeURIComponent(session.refreshToken)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=2592000${secure}`,
    sessionHintCookie(session, roleOverride),
  ];
}

export function clearAuthCookies(): [string, string, string] {
  return [
    "opta_access_token=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0",
    "opta_refresh_token=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0",
    "opta_session_hint=; Path=/; SameSite=Lax; Max-Age=0; Secure",
  ];
}


export type ResolvedAuth = {
  user: AuthUser | null;
  setCookieHeaders: string[];
  accessToken: string | null;
};

/**
 * Resolve the current server-side session. If the access token is expired,
 * rotate the refresh token and verify the new access token before trusting it.
 * A rotated refresh token is always returned as a new HttpOnly cookie.
 */
export async function resolveAuthUser(env: unknown, request: Request): Promise<ResolvedAuth> {
  const tokens = getAuthCookies(request);
  if (tokens.accessToken) {
    const user = await getUser(env, tokens.accessToken);
    if (user) return { user, setCookieHeaders: [], accessToken: tokens.accessToken };
  }

  if (tokens.refreshToken) {
    const session = await refreshSession(env, tokens.refreshToken);
    if (session) {
      const user = await getUser(env, session.accessToken);
      if (user) return { user, setCookieHeaders: setAuthCookies(session), accessToken: session.accessToken };
    }
  }

  return {
    user: null,
    setCookieHeaders: tokens.accessToken || tokens.refreshToken ? clearAuthCookies() : [],
    accessToken: null,
  };
}
