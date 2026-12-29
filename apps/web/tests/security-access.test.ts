import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import {
  requestPasswordRecovery,
  resolveAuthUser,
  revokeCurrentSession,
  setPasswordWithSession,
} from "../app/lib/auth.ts";
import {
  readAuthHashParams,
  recoveryErrorMessage,
  recoveryRedirectTarget,
} from "../app/lib/recovery.ts";
import { requireAdmin, requireAdminAction } from "../app/lib/admin.server.ts";

const env = {
  SUPABASE_URL: "https://example.supabase.co",
  SUPABASE_ANON_KEY: "publishable-test-key",
};

const customer = {
  id: "11111111-1111-4111-8111-111111111111",
  email: "client@opta.test",
  user_metadata: { display_name: "Client Test" },
  app_metadata: { role: "customer" },
};

const administrator = {
  id: "22222222-2222-4222-8222-222222222222",
  email: "admin@opta.test",
  user_metadata: { display_name: "Admin Test" },
  app_metadata: { role: "admin" },
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function profileFor(user: typeof customer) {
  return {
    id: user.id,
    email: user.email,
    display_name: user.user_metadata.display_name,
    role: user.app_metadata.role,
    seller_profile_id: null,
    courier_application_id: null,
    created_at: "2026-12-28T00:00:00Z",
    updated_at: "2026-12-28T00:00:00Z",
  };
}

test("an expired session is refreshed and the rotated cookies are returned", async (t) => {
  let userRequests = 0;
  let refreshRequests = 0;
  t.mock.method(globalThis, "fetch", async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    const authorization = new Headers(init?.headers).get("Authorization");
    if (url === `${env.SUPABASE_URL}/auth/v1/user`) {
      userRequests += 1;
      if (authorization === "Bearer new-access-token") {
        return jsonResponse(administrator);
      }
      return jsonResponse({ msg: "JWT expired" }, 401);
    }
    if (url === `${env.SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`) {
      refreshRequests += 1;
      const body = JSON.parse(String(init?.body ?? "{}")) as { refresh_token?: string };
      assert.equal(body.refresh_token, "old-refresh-token");
      return jsonResponse({
        access_token: "new-access-token",
        refresh_token: "new-refresh-token",
        expires_in: 3600,
        user: administrator,
      });
    }
    if (url.startsWith(`${env.SUPABASE_URL}/rest/v1/profiles?`)) {
      assert.equal(authorization, "Bearer new-access-token");
      return jsonResponse([profileFor(administrator)]);
    }
    throw new Error(`Unexpected URL: ${url}`);
  });

  const request = new Request("https://opta.local/livreur/tableau-de-bord", {
    headers: {
      cookie: "opta_access_token=expired-access-token; opta_refresh_token=old-refresh-token",
    },
  });
  const auth = await requireAdmin(env, request);

  assert.ok(!(auth instanceof Response));
  assert.equal(auth.user.id, administrator.id);
  assert.equal(auth.accessToken, "new-access-token");
  assert.equal(userRequests, 2);
  assert.equal(refreshRequests, 1);
  const cookies = auth.headers.getSetCookie();
  assert.equal(cookies.length, 3);
  assert.match(cookies[0] ?? "", /^opta_access_token=new-access-token;.*HttpOnly/);
  assert.match(cookies[1] ?? "", /^opta_refresh_token=new-refresh-token;.*HttpOnly/);
  assert.match(cookies[2] ?? "", /^opta_session_hint=admin;/);
});

test("an invalid refresh token clears stale session cookies", async (t) => {
  t.mock.method(globalThis, "fetch", async (input: string | URL | Request) => {
    const url = String(input);
    if (url === `${env.SUPABASE_URL}/auth/v1/user` || url.includes("/auth/v1/token?")) {
      return jsonResponse({ msg: "invalid session" }, 401);
    }
    throw new Error(`Unexpected URL: ${url}`);
  });

  const resolved = await resolveAuthUser(
    env,
    new Request("https://opta.local/compte", {
      headers: {
        cookie: "opta_access_token=expired; opta_refresh_token=revoked",
      },
    }),
  );

  assert.equal(resolved.user, null);
  assert.equal(resolved.accessToken, null);
  assert.equal(resolved.setCookieHeaders.length, 3);
  assert.match(resolved.setCookieHeaders[0] ?? "", /Max-Age=0/);
  assert.match(resolved.setCookieHeaders[1] ?? "", /Max-Age=0/);
});

test("logout rotates an expired session before revoking it server-side", async (t) => {
  let logoutAuthorization: string | null = null;
  t.mock.method(globalThis, "fetch", async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    const authorization = new Headers(init?.headers).get("Authorization");
    if (url === `${env.SUPABASE_URL}/auth/v1/user`) {
      return authorization === "Bearer refreshed-access-token"
        ? jsonResponse(administrator)
        : jsonResponse({ msg: "JWT expired" }, 401);
    }
    if (url === `${env.SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`) {
      return jsonResponse({
        access_token: "refreshed-access-token",
        refresh_token: "refreshed-refresh-token",
        expires_in: 3600,
        user: administrator,
      });
    }
    if (url === `${env.SUPABASE_URL}/auth/v1/logout`) {
      logoutAuthorization = authorization;
      return new Response(null, { status: 204 });
    }
    throw new Error(`Unexpected URL: ${url}`);
  });

  const result = await revokeCurrentSession(
    env,
    new Request("https://opta.local/compte", {
      method: "POST",
      headers: {
        cookie: "opta_access_token=expired-access-token; opta_refresh_token=valid-refresh-token",
      },
    }),
  );

  assert.equal(result.revoked, true);
  assert.equal(logoutAuthorization, "Bearer refreshed-access-token");
});

test("a customer is redirected away from the admin loader", async (t) => {
  t.mock.method(globalThis, "fetch", async (input: string | URL | Request) => {
    const url = String(input);
    if (url === `${env.SUPABASE_URL}/auth/v1/user`) {
      return jsonResponse(customer);
    }
    if (url.startsWith(`${env.SUPABASE_URL}/rest/v1/profiles?`)) {
      return jsonResponse([profileFor(customer)]);
    }
    throw new Error(`Unexpected URL: ${url}`);
  });

  const result = await requireAdmin(
    env,
    new Request("https://opta.local/admin", {
      headers: { cookie: "opta_access_token=customer-access-token" },
    }),
  );

  assert.ok(result instanceof Response);
  assert.equal(result.status, 302);
  assert.equal(result.headers.get("Location"), "/compte");
});

test("admin mutations reject a cross-origin request before any authorization lookup", async (t) => {
  const fetchMock = t.mock.method(globalThis, "fetch", async () => {
    throw new Error("fetch should not be called");
  });

  const result = await requireAdminAction(
    env,
    new Request("https://opta.local/admin/commandes/00000000-0000-4000-8000-000000000000", {
      method: "POST",
      headers: {
        origin: "https://evil.example",
        cookie: "opta_access_token=admin-access-token",
      },
    }),
  );

  assert.ok(result instanceof Response);
  assert.equal(result.status, 403);
  assert.equal(fetchMock.mock.callCount(), 0);
});

const routesUrl = new URL("../app/routes/", import.meta.url);
const routeFiles = (readdirSync(routesUrl, { recursive: true }) as string[])
  .filter((file) => file.endsWith(".tsx"))
  .map((file) => {
    const normalized = file.replaceAll("\\", "/");
    return {
      file: normalized,
      source: readFileSync(new URL(normalized, routesUrl), "utf8"),
    };
  });

test("every admin loader and mutation keeps its server admin guard", () => {
  for (const route of routeFiles.filter((entry) => entry.file.startsWith("admin/"))) {
    if (route.source.includes("export async function loader")) {
      assert.match(route.source, /requireAdmin\b/, `${route.file} loader lacks requireAdmin`);
    }
    if (route.source.includes("export async function action")) {
      assert.match(route.source, /requireAdminAction\b/, `${route.file} action lacks requireAdminAction`);
    }
  }
});

test("every route mutation checks origin or calls a guarded action helper", () => {
  for (const route of routeFiles) {
    if (!route.source.includes("export async function action")) continue;
    assert.match(
      route.source,
      /sameOrigin|requireAdminAction|requireSellerAction|requireCourierAction/,
      `${route.file} action lacks an origin/authorization guard`,
    );
  }
});

test("a verified invite or recovery session can set a new password", async (t) => {
  t.mock.method(globalThis, "fetch", async (input: string | URL | Request, init?: RequestInit) => {
    assert.equal(String(input), `${env.SUPABASE_URL}/auth/v1/user`);
    assert.equal(init?.method, "PUT");
    assert.equal(
      new Headers(init?.headers).get("Authorization"),
      "Bearer invite-access-token",
    );
    const body = JSON.parse(String(init?.body ?? "{}")) as { password?: string };
    assert.equal(body.password, "long-enough-password");
    return jsonResponse({
      ...administrator,
      email: "invited@opta.test",
    });
  });

  const result = await setPasswordWithSession(
    env,
    "invite-access-token",
    "invite-refresh-token",
    "long-enough-password",
  );
  assert.ok(result.ok);
  assert.equal(result.session.user.id, administrator.id);
  assert.equal(result.session.accessToken, "invite-access-token");
  assert.equal(result.session.refreshToken, "invite-refresh-token");
});

test("an incomplete or weak password link is refused before calling Auth", async (t) => {
  const fetchMock = t.mock.method(globalThis, "fetch", async () => jsonResponse({}));
  const incomplete = await setPasswordWithSession(env, "access-token", "", "long-enough-password");
  const weak = await setPasswordWithSession(env, "access-token", "refresh-token", "short");
  assert.equal(incomplete.ok, false);
  assert.equal(weak.ok, false);
  assert.equal(fetchMock.mock.callCount(), 0);
});

test("the invite and recovery password route is wired and clears tokens from the URL", () => {
  const routes = readFileSync(new URL("../app/routes.ts", import.meta.url), "utf8");
  assert.match(routes, /route\("definir-mot-de-passe", "routes\/set-password\.tsx"\)/);
  const page = readFileSync(new URL("../app/routes/set-password.tsx", import.meta.url), "utf8");
  assert.match(page, /window\.location\.hash/);
  assert.match(page, /window\.history\.replaceState/);
  assert.match(page, /sameOrigin/);
});

test("password recovery requests target the dedicated reset route", async (t) => {
  const forgot = readFileSync(
    new URL("../app/routes/forgot-password.tsx", import.meta.url),
    "utf8",
  );
  assert.match(forgot, /new URL\(request\.url\)\.origin\}\/definir-mot-de-passe/);
  assert.match(forgot, /requestPasswordRecovery\(env, email, redirectTo\)/);

  const fetchMock = t.mock.method(globalThis, "fetch", async (input: string | URL | Request, init?: RequestInit) => {
    assert.equal(String(input), `${env.SUPABASE_URL}/auth/v1/recover`);
    const headers = new Headers(init?.headers);
    assert.equal(headers.get("apikey"), env.SUPABASE_ANON_KEY);
    assert.equal(headers.get("Authorization"), `Bearer ${env.SUPABASE_ANON_KEY}`);
    const body = JSON.parse(String(init?.body ?? "{}")) as {
      email?: string;
      redirect_to?: string;
    };
    assert.equal(body.email, "test@example.com");
    assert.equal(
      body.redirect_to,
      "https://opta.carabin.workers.dev/definir-mot-de-passe",
    );
    return jsonResponse({});
  });

  await requestPasswordRecovery(
    env,
    "test@example.com",
    "https://opta.carabin.workers.dev/definir-mot-de-passe",
  );
  assert.equal(fetchMock.mock.callCount(), 1);
});

test("a recovery fragment landing on the site root is routed to the reset form", () => {
  const recoveryHash = "#access_token=access&refresh_token=refresh&type=recovery";
  assert.equal(
    recoveryRedirectTarget("/", "", recoveryHash),
    `/definir-mot-de-passe${recoveryHash}`,
  );
  assert.equal(
    recoveryRedirectTarget("/catalogue", "?q=casque", recoveryHash),
    `/definir-mot-de-passe?q=casque${recoveryHash}`,
  );
  assert.equal(
    recoveryRedirectTarget("/", "", "#access_token=a&refresh_token=b&type=invite"),
    "/definir-mot-de-passe#access_token=a&refresh_token=b&type=invite",
  );
  assert.equal(
    recoveryRedirectTarget("/definir-mot-de-passe", "", recoveryHash),
    null,
  );
  assert.equal(recoveryRedirectTarget("/", "", ""), null);
  assert.equal(recoveryRedirectTarget("/", "", "#error=unexpected"), null);

  const expiredHash =
    "#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired";
  assert.equal(
    recoveryRedirectTarget("/", "", expiredHash),
    `/definir-mot-de-passe${expiredHash}`,
  );
});

test("expired recovery links get an explicit message without leaking the token", () => {
  const expired = readAuthHashParams(
    "",
    "#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired",
  );
  const message = recoveryErrorMessage(expired);
  assert.match(message ?? "", /expiré ou a déjà été utilisé/);
  assert.match(message ?? "", /Demandez un nouveau lien/);
  assert.doesNotMatch(message ?? "", /access_token|refresh_token|token=/i);
  assert.equal(recoveryErrorMessage({ accessToken: "", refreshToken: "", type: "recovery", error: "", errorCode: "", errorDescription: "" }), null);

  const query = readAuthHashParams("?access_token=query-access&refresh_token=query-refresh&type=recovery", "");
  assert.equal(query.accessToken, "query-access");
  assert.equal(query.refreshToken, "query-refresh");
});

test("the root layout catches recovery fragments and the reset page handles errors", () => {
  const root = readFileSync(new URL("../app/root.tsx", import.meta.url), "utf8");
  const redirect = readFileSync(
    new URL("../app/components/auth-recovery-redirect.tsx", import.meta.url),
    "utf8",
  );
  const page = readFileSync(new URL("../app/routes/set-password.tsx", import.meta.url), "utf8");
  assert.match(root, /<AuthRecoveryRedirect \/>/);
  assert.match(redirect, /recoveryRedirectTarget\(location\.pathname, location\.search, location\.hash\)/);
  assert.match(redirect, /window\.location\.replace\(target\)/);
  assert.match(page, /readAuthHashParams\(window\.location\.search, window\.location\.hash\)/);
  assert.match(page, /recoveryErrorMessage\(params\)/);
  assert.match(page, /Demander un nouveau lien/);
});

test("recovery completion returns to login with a success message instead of auto-signing in", () => {
  const page = readFileSync(new URL("../app/routes/set-password.tsx", import.meta.url), "utf8");
  const login = readFileSync(new URL("../app/routes/login.tsx", import.meta.url), "utf8");
  assert.match(page, /if \(flow !== "invite"\)/);
  assert.match(page, /redirect\("\/connexion\?reset=success"\)/);
  assert.match(page, /name="flow" value=\{flow\}/);
  assert.match(login, /resetSuccess: url\.searchParams\.get\("reset"\) === "success"/);
  assert.match(login, /Votre mot de passe a été défini/);
  assert.match(login, /className="auth-success" role="status"/);
});

test("auth forms submit through React Router to their actual routes", () => {
  const expectations: [string, string][] = [
    ["login.tsx", "/connexion"],
    ["register.tsx", "/inscription"],
    ["forgot-password.tsx", "/mot-de-passe-oublie"],
    ["set-password.tsx", "/definir-mot-de-passe"],
  ];
  for (const [file, actionPath] of expectations) {
    const source = readFileSync(new URL(`../app/routes/${file}`, import.meta.url), "utf8");
    assert.match(
      source,
      new RegExp(`<Form[^>]*method="post"[^>]*action="${actionPath}"`),
      `${file} must submit through React Router to ${actionPath}`,
    );
    assert.doesNotMatch(
      source,
      /fetch\("\//,
      `${file} must not bypass the router with a relative fetch`,
    );
  }
});
