import assert from "node:assert/strict";
import test from "node:test";
import {
  createAuthenticatedOrder,
  isCheckoutEnabled,
  loadOwnerOrders,
} from "../app/lib/orders.ts";

const env = {
  SUPABASE_URL: "https://example.supabase.co",
  SUPABASE_ANON_KEY: "publishable-test-key",
};
const customerId = "11111111-1111-4111-8111-111111111111";
const orderId = "99999999-9999-4999-8999-999999999999";
const idempotencyKey = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
const productId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

test("checkout stays disabled unless both configuration and the explicit flag are present", () => {
  assert.equal(isCheckoutEnabled(env), false);
  assert.equal(isCheckoutEnabled({ ...env, OPTA_CHECKOUT_ENABLED: "true" }), true);
  assert.equal(isCheckoutEnabled({ OPTA_CHECKOUT_ENABLED: "true" }), false);
  assert.equal(
    isCheckoutEnabled({ SUPABASE_URL: "http://example.supabase.co", SUPABASE_ANON_KEY: "key", OPTA_CHECKOUT_ENABLED: "true" }),
    false,
  );
});

test("authenticated order client sends only product ids and quantities", async (t) => {
  let bodyText = "";
  let requestUrl = "";
  let requestInit: RequestInit | undefined;
  t.mock.method(globalThis, "fetch", async (input: string | URL | Request, init?: RequestInit) => {
    requestUrl = String(input);
    requestInit = init;
    bodyText = String(init?.body ?? "");
    return new Response(
      JSON.stringify({ message: "Insufficient stock for a selected product" }),
      { status: 400, headers: { "content-type": "application/json" } },
    );
  });

  const result = await createAuthenticatedOrder(env, {
    accessToken: "customer-access-token",
    idempotencyKey,
    customerName: "Client Test",
    customerPhone: "+261340000000",
    deliveryAddress: "Antananarivo centre",
    pilotZone: "Antananarivo",
    items: [{ productId, quantity: 2 }],
  });

  assert.equal(result.ok, false);
  assert.match(result.error, /quantité suffisante/i);
  assert.equal(requestUrl, "https://example.supabase.co/rest/v1/rpc/create_authenticated_order");
  assert.equal(requestInit?.method, "POST");
  const headers = new Headers(requestInit?.headers);
  assert.equal(headers.get("Authorization"), "Bearer customer-access-token");
  assert.doesNotMatch(bodyText, /price|total/i);
  const body = JSON.parse(bodyText) as { p_items: Array<Record<string, unknown>> };
  assert.deepEqual(body.p_items, [{ product_id: productId, quantity: 2 }]);
});

test("authenticated order client validates quantities before calling Supabase", async (t) => {
  const fetchMock = t.mock.method(globalThis, "fetch", async () => {
    throw new Error("fetch should not be called");
  });
  const result = await createAuthenticatedOrder(env, {
    accessToken: "customer-access-token",
    idempotencyKey,
    customerName: "Client Test",
    customerPhone: "+261340000000",
    deliveryAddress: "Antananarivo centre",
    pilotZone: "Antananarivo",
    items: [{ productId, quantity: 0 }],
  });
  assert.equal(result.ok, false);
  assert.equal(fetchMock.mock.callCount(), 0);
});

test("owner order history reads the current user's orders with nested items", async (t) => {
  let requestUrl = "";
  let requestInit: RequestInit | undefined;
  t.mock.method(globalThis, "fetch", async (input: string | URL | Request, init?: RequestInit) => {
    requestUrl = String(input);
    requestInit = init;
    return new Response(
      JSON.stringify([
        {
          id: orderId,
          reference: "OPTA-0123456789ABCDEF",
          customer_name: "Client Test",
          customer_phone: "+261340000000",
          delivery_address: "Antananarivo centre",
          pilot_zone: "Antananarivo",
          total_mga: 22500,
          currency: "MGA",
          payment_method: "cash_on_delivery",
          status: "confirmed",
          created_at: "2026-12-28T12:00:00Z",
          updated_at: "2026-12-28T12:00:00Z",
          order_items: [
            {
              id: "88888888-8888-4888-8888-888888888888",
              title_snapshot: "Produit A",
              unit_price_mga: 10000,
              quantity: 2,
              origin_snapshot: "made_in_madagascar",
              created_at: "2026-12-28T12:00:00Z",
            },
          ],
        },
      ]),
      { status: 200, headers: { "content-type": "application/json" } },
    );
  });

  const result = await loadOwnerOrders(env, "customer-access-token", customerId);

  assert.equal(result.ok, true);
  assert.equal(result.orders.length, 1);
  assert.equal(result.orders[0]?.reference, "OPTA-0123456789ABCDEF");
  assert.equal(result.orders[0]?.items[0]?.titleSnapshot, "Produit A");
  assert.equal(result.orders[0]?.items[0]?.unitPriceMga, 10000);
  const parsedUrl = new URL(requestUrl);
  assert.equal(parsedUrl.pathname, "/rest/v1/orders");
  assert.equal(parsedUrl.searchParams.get("user_id"), `eq.${customerId}`);
  assert.match(parsedUrl.searchParams.get("select") ?? "", /order_items/);
  assert.equal(parsedUrl.searchParams.get("limit"), "50");
  const headers = new Headers(requestInit?.headers);
  assert.equal(headers.get("Authorization"), "Bearer customer-access-token");
});

test("owner order lookup by reference is scoped to the owner", async (t) => {
  let requestUrl = "";
  t.mock.method(globalThis, "fetch", async (input: string | URL | Request) => {
    requestUrl = String(input);
    return new Response("[]", { status: 200, headers: { "content-type": "application/json" } });
  });

  const valid = await loadOwnerOrders(env, "customer-access-token", customerId, "OPTA-0123456789ABCDEF");
  assert.equal(valid.ok, true);
  assert.deepEqual(valid.orders, []);
  const parsedUrl = new URL(requestUrl);
  assert.equal(parsedUrl.searchParams.get("reference"), "eq.OPTA-0123456789ABCDEF");
  assert.equal(parsedUrl.searchParams.get("limit"), "1");
});

test("invalid order reference makes no request", async (t) => {
  const fetchMock = t.mock.method(globalThis, "fetch", async () => {
    throw new Error("fetch should not be called");
  });
  const invalid = await loadOwnerOrders(env, "customer-access-token", customerId, "not-a-reference");
  assert.equal(invalid.ok, true);
  assert.deepEqual(invalid.orders, []);
  assert.equal(fetchMock.mock.callCount(), 0);
});
