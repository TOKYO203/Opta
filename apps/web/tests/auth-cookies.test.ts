import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { clearAuthCookies, safeInternalRedirect, setAuthCookies } from "../app/lib/auth.ts";

const headerSource = readFileSync(
  new URL("../app/components/site-header.tsx", import.meta.url),
  "utf8",
);

const session = {
  accessToken: "access-token-value",
  refreshToken: "refresh-token-value",
  expiresIn: 3600,
  user: {
    id: "user-1",
    email: "user@example.test",
    appMetadata: { role: "seller" },
  },
};

test("setAuthCookies keeps tokens HttpOnly and exposes only a UI role hint", () => {
  const cookies = setAuthCookies(session);

  assert.equal(cookies.length, 3);
  assert.match(cookies[0], /^opta_access_token=.*HttpOnly/);
  assert.match(cookies[1], /^opta_refresh_token=.*HttpOnly/);
  assert.match(cookies[2], /^opta_session_hint=seller;/);
  assert.doesNotMatch(cookies[2], /HttpOnly/);
  assert.match(cookies[2], /Secure/);
});

test("setAuthCookies lowers unknown roles to a generic user hint", () => {
  const cookies = setAuthCookies({
    ...session,
    user: { ...session.user, appMetadata: { role: "unexpected-role" } },
  });

  assert.match(cookies[2], /^opta_session_hint=user;/);
});

test("setAuthCookies can use the trusted profile role supplied at login", () => {
  const cookies = setAuthCookies(
    {
      ...session,
      user: { ...session.user, appMetadata: { role: "customer" } },
    },
    "admin",
  );

  assert.match(cookies[2], /^opta_session_hint=admin;/);
});

test("setAuthCookies exposes the courier hint without granting server access", () => {
  const cookies = setAuthCookies(session, "courier");

  assert.match(cookies[2], /^opta_session_hint=courier;/);
  assert.doesNotMatch(cookies[2], /HttpOnly/);
  assert.match(cookies[0], /HttpOnly/);
});

test("clearAuthCookies expires tokens and clears the UI hint", () => {
  const cookies = clearAuthCookies();

  assert.equal(cookies.length, 3);
  assert.equal(cookies.every((cookie) => /Max-Age=0/.test(cookie)), true);
  assert.match(cookies[2], /^opta_session_hint=;/);
});

test("the client header never tries to read the HttpOnly access token", () => {
  assert.match(headerSource, /opta_session_hint/);
  assert.doesNotMatch(headerSource, /opta_access_token/);
});

test("login redirects accept only internal paths", () => {
  assert.equal(safeInternalRedirect("/checkout"), "/checkout");
  assert.equal(safeInternalRedirect("/historique-commandes?tri=recent"), "/historique-commandes?tri=recent");
  assert.equal(safeInternalRedirect("https://evil.example"), null);
  assert.equal(safeInternalRedirect("//evil.example"), null);
  assert.equal(safeInternalRedirect("/\\evil.example"), null);
  assert.equal(safeInternalRedirect("/connexion"), null);
  assert.equal(safeInternalRedirect("javascript:alert(1)"), null);
});
