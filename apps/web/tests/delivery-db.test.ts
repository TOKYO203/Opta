import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";

const migrationsDir = fileURLToPath(
  new URL("../../../supabase/migrations", import.meta.url),
);
const adminId = "11111111-1111-4111-8111-111111111111";
const courierOneId = "22222222-2222-4222-8222-222222222222";
const courierTwoId = "33333333-3333-4333-8333-333333333333";
const rejectedCourierId = "44444444-4444-4444-8444-444444444444";
const buyerId = "55555555-5555-4555-8555-555555555555";
const categoryId = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const productId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const orderKey = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
const secondOrderKey = "ffffffff-ffff-4fff-8fff-ffffffffffff";

async function actAs(db: PGlite, userId: string | null, role: "authenticated" | "anon") {
  await db.exec("reset role");
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [userId ?? ""]);
  await db.exec(`set role ${role}`);
}

async function insertCourierApplication(
  db: PGlite,
  userId: string,
  reference: string,
  fullName: string,
  phone: string,
) {
  await actAs(db, userId, "authenticated");
  const result = await db.query<{ id: string }>(
    `insert into public.courier_applications (
       reference, full_name, phone, email, transport, zones, availability,
       experience, pilot_zone, consent_given, consent_at, applicant_user_id
     ) values (
       $1, $2, $3, 'courier@opta.test', 'motorcycle', 'Antananarivo centre',
       'Lun-Sam', 'Permis et expérience', 'Antananarivo', true, now(), $4
     ) returning id`,
    [reference, fullName, phone, userId],
  );
  return result.rows[0]?.id ?? "";
}

async function approveCourier(db: PGlite, applicationId: string) {
  await actAs(db, adminId, "authenticated");
  await db.query(
    "select public.admin_update_partner_application('courier', $1, 'approved', null)",
    [applicationId],
  );
}

test("delivery cycle: linked courier, missions, status transitions and history", async () => {
  const db = new PGlite({ extensions: { pgcrypto } });

  try {
    await db.exec(`
      create role anon nologin;
      create role authenticated nologin;

      create schema auth;
      create table auth.users (
        id uuid primary key,
        email text,
        raw_user_meta_data jsonb not null default '{}'::jsonb,
        raw_app_meta_data jsonb not null default '{}'::jsonb
      );
      create or replace function auth.uid() returns uuid
        language sql stable
        as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      grant usage on schema auth to anon, authenticated;
      grant execute on function auth.uid() to anon, authenticated;
      grant usage on schema public to anon, authenticated;

      create schema storage;
      create table storage.buckets (
        id text primary key,
        name text,
        public boolean not null default false,
        file_size_limit bigint,
        allowed_mime_types text[]
      );
      create table storage.objects (
        id uuid primary key default gen_random_uuid(),
        bucket_id text not null,
        name text not null,
        owner uuid,
        created_at timestamptz not null default now()
      );
      alter table storage.objects enable row level security;
      grant usage on schema storage to anon, authenticated;
      grant select on storage.buckets to authenticated;
      grant select on storage.objects to anon;
      grant select, insert, update, delete on storage.objects to authenticated;
    `);

    const migrations = readdirSync(migrationsDir)
      .filter((file) => file.endsWith(".sql"))
      .sort();
    for (const file of migrations) {
      await db.exec(readFileSync(path.join(migrationsDir, file), "utf8"));
    }

    await db.query(
      `insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data)
       values
         ($1, 'admin@opta.test', '{"display_name":"Admin Test"}', '{"role":"admin"}'),
         ($2, 'courier1@opta.test', '{"display_name":"Livreur Un"}', '{}'),
         ($3, 'courier2@opta.test', '{"display_name":"Livreur Deux"}', '{}'),
         ($4, 'courier3@opta.test', '{"display_name":"Livreur Refusé"}', '{}'),
         ($5, 'buyer@opta.test', '{"display_name":"Acheteur Test"}', '{}')`,
      [adminId, courierOneId, courierTwoId, rejectedCourierId, buyerId],
    );
    await db.query(
      "insert into public.categories (id, name, slug, is_active) values ($1, 'Kits', 'kits', true)",
      [categoryId],
    );
    await db.query(
      `insert into public.products (
         id, category_id, name, slug, short_description, description,
         product_type, origin, price_mga, stock_quantity, status, published_at
       ) values (
         $1, $2, 'Produit livraison', 'produit-livraison',
         'Produit de test livraison', 'Description du produit de test livraison.',
         'kit', 'made_in_madagascar', 15000, 5, 'published', now()
       )`,
      [productId, categoryId],
    );

    await actAs(db, buyerId, "authenticated");
    const createdOrder = await db.query<{ order_id: string; total_mga: number | string }>(
      `select * from public.create_authenticated_order(
         'Acheteur Test', '+261340000555', 'Lot II A, Antananarivo', 'Antananarivo',
         $1::jsonb, $2::uuid
       )`,
      [JSON.stringify([{ product_id: productId, quantity: 1 }]), orderKey],
    );
    const orderId = createdOrder.rows[0]?.order_id;
    assert.ok(orderId);
    assert.equal(Number(createdOrder.rows[0]?.total_mga), 15000);

    await actAs(db, adminId, "authenticated");
    const initialHistory = await db.query<{
      from_status: string | null;
      to_status: string;
      source: string;
    }>(
      `select from_status, to_status, source
       from public.order_status_history
       where order_id = $1
       order by created_at, id`,
      [orderId],
    );
    assert.deepEqual(initialHistory.rows, [
      { from_status: null, to_status: "confirmed", source: "customer" },
    ]);

    const courierOneApp = await insertCourierApplication(
      db, courierOneId, "LIV-ONE-1", "Livreur Un", "+261340000222",
    );
    const courierTwoApp = await insertCourierApplication(
      db, courierTwoId, "LIV-TWO-1", "Livreur Deux", "+261340000333",
    );
    assert.ok(courierOneApp);
    assert.ok(courierTwoApp);

    await actAs(db, courierOneId, "authenticated");
    const ownApplications = await db.query<{ count: number }>(
      "select count(*)::int as count from public.courier_applications",
    );
    assert.equal(ownApplications.rows[0]?.count, 1);
    await actAs(db, courierTwoId, "authenticated");
    const ownApplicationsTwo = await db.query<{ count: number }>(
      "select count(*)::int as count from public.courier_applications",
    );
    assert.equal(ownApplicationsTwo.rows[0]?.count, 1);

    await approveCourier(db, courierOneApp);
    await approveCourier(db, courierTwoApp);

    await actAs(db, courierOneId, "authenticated");
    const courierProfile = await db.query<{ role: string; courier_application_id: string }>(
      "select role, courier_application_id from public.profiles where id = $1",
      [courierOneId],
    );
    assert.equal(courierProfile.rows[0]?.role, "courier");
    assert.equal(courierProfile.rows[0]?.courier_application_id, courierOneApp);
    await db.query(
      `select public.courier_update_profile(
         'Livreur Un', '+261340000222', 'courier1@opta.test', 'bicycle',
         'Antananarivo centre et périphérie', 'Lun-Sam 08h-18h', 'Expérience mise à jour'
       )`,
    );
    const updatedProfile = await db.query<{ transport: string; zones: string }>(
      "select transport, zones from public.courier_applications where id = $1",
      [courierOneApp],
    );
    assert.equal(updatedProfile.rows[0]?.transport, "bicycle");
    assert.match(updatedProfile.rows[0]?.zones ?? "", /périphérie/);

    const rejectedApp = await insertCourierApplication(
      db, rejectedCourierId, "LIV-REF-1", "Livreur Refusé", "+261340000444",
    );
    await actAs(db, adminId, "authenticated");
    await db.query(
      "select public.admin_update_partner_application('courier', $1, 'rejected', 'Dossier incomplet')",
      [rejectedApp],
    );
    await db.exec("reset role");
    const rejectedProfile = await db.query<{ role: string; courier_application_id: string | null }>(
      "select role, courier_application_id from public.profiles where id = $1",
      [rejectedCourierId],
    );
    assert.equal(rejectedProfile.rows[0]?.role, "customer");
    assert.equal(rejectedProfile.rows[0]?.courier_application_id, null);

    const unlinkedApp = await db.query<{ id: string }>(
      `insert into public.courier_applications (
         reference, full_name, phone, transport, zones, availability,
         pilot_zone, consent_given, consent_at, status
       ) values (
         'LIV-UNLINKED-1', 'Livreur Non Lié', '+261340000666', 'car',
         'Antananarivo', 'Lun-Ven', 'Antananarivo', true, now(), 'approved'
       ) returning id`,
    );
    const unlinkedId = unlinkedApp.rows[0]?.id;
    assert.ok(unlinkedId);

    await actAs(db, courierOneId, "authenticated");
    await assert.rejects(
      () => db.query(
        "select public.admin_transition_order_status($1, 'prepared', null)",
        [orderId],
      ),
      /Admin permission required/i,
    );
    await assert.rejects(
      () => db.query(
        "select public.admin_assign_delivery_mission($1, $2)",
        [orderId, courierOneApp],
      ),
      /Admin permission required/i,
    );

    await actAs(db, adminId, "authenticated");
    await assert.rejects(
      () => db.query(
        "select public.admin_assign_delivery_mission($1, $2)",
        [orderId, courierOneApp],
      ),
      /Order must be prepared/i,
    );
    await assert.rejects(
      () => db.query(
        "select public.admin_assign_delivery_mission($1, $2)",
        [orderId, unlinkedId],
      ),
      /Courier account is not linked/i,
    );
    await assert.rejects(
      () => db.query(
        "select public.admin_assign_delivery_mission($1, $2)",
        [orderId, rejectedApp],
      ),
      /approved courier application is required/i,
    );

    await db.query(
      "select public.admin_transition_order_status($1, 'prepared', null)",
      [orderId],
    );
    await assert.rejects(
      () => db.query(
        "select public.admin_transition_order_status($1, 'delivered', null)",
        [orderId],
      ),
      /Invalid order status transition/i,
    );
    const assignment = await db.query<{
      result: { mission_id: string; order_status: string };
    }>(
      "select public.admin_assign_delivery_mission($1, $2) as result",
      [orderId, courierOneApp],
    );
    const missionId = assignment.rows[0]?.result?.mission_id;
    assert.ok(missionId);
    assert.equal(assignment.rows[0]?.result?.order_status, "assigned");
    await assert.rejects(
      () => db.query(
        "select public.admin_assign_delivery_mission($1, $2)",
        [orderId, courierTwoApp],
      ),
      /active mission cannot be reassigned/i,
    );

    await actAs(db, courierOneId, "authenticated");
    const ownMissions = await db.query<{
      mission_id: string;
      mission_status: string;
      order_reference: string;
      customer_name: string;
      customer_phone: string;
      delivery_address: string;
      items: Array<{ title: string; quantity: number }>;
    }>("select * from public.courier_list_missions()");
    assert.equal(ownMissions.rows.length, 1);
    assert.equal(ownMissions.rows[0]?.mission_id, missionId);
    assert.match(ownMissions.rows[0]?.order_reference ?? "", /^OPTA-[A-F0-9]{16}$/);
    assert.equal(ownMissions.rows[0]?.customer_name, "Acheteur Test");
    assert.equal(ownMissions.rows[0]?.customer_phone, "+261340000555");
    assert.equal(ownMissions.rows[0]?.delivery_address, "Lot II A, Antananarivo");
    assert.equal(ownMissions.rows[0]?.items.length, 1);
    assert.equal(ownMissions.rows[0]?.items[0]?.title, "Produit livraison");

    const ownMissionsRls = await db.query<{ count: number }>(
      "select count(*)::int as count from public.delivery_missions",
    );
    assert.equal(ownMissionsRls.rows[0]?.count, 1);
    const ownHistoryRls = await db.query<{ count: number }>(
      "select count(*)::int as count from public.order_status_history",
    );
    assert.equal(ownHistoryRls.rows[0]?.count, 0);

    await actAs(db, courierTwoId, "authenticated");
    const otherMissions = await db.query<{ count: number }>(
      "select count(*)::int as count from public.delivery_missions",
    );
    const otherMissionList = await db.query<{ count: number }>(
      "select count(*)::int as count from public.courier_list_missions()",
    );
    const otherOrders = await db.query<{ count: number }>(
      "select count(*)::int as count from public.orders",
    );
    assert.equal(otherMissions.rows[0]?.count, 0);
    assert.equal(otherMissionList.rows[0]?.count, 0);
    assert.equal(otherOrders.rows[0]?.count, 0);
    await assert.rejects(
      () => db.query(
        "select public.courier_update_mission_status($1, 'accepted')",
        [missionId],
      ),
      /Mission not found/i,
    );
    await assert.rejects(
      () => db.query(
        "update public.delivery_missions set status = 'delivered' where id = $1",
        [missionId],
      ),
      /permission denied/i,
    );

    await actAs(db, courierOneId, "authenticated");
    await assert.rejects(
      () => db.query(
        "select public.courier_update_mission_status($1, 'delivered')",
        [missionId],
      ),
      /Invalid mission status transition/i,
    );
    await db.query(
      "select public.courier_update_mission_status($1, 'accepted')",
      [missionId],
    );
    await db.query(
      "select public.courier_update_mission_status($1, 'picked_up')",
      [missionId],
    );
    const inTransit = await db.query<{ order_status: string }>(
      "select public.courier_update_mission_status($1, 'in_transit') as result",
      [missionId],
    );
    assert.match(JSON.stringify(inTransit.rows[0]), /out_for_delivery/);
    await actAs(db, adminId, "authenticated");
    const afterInTransit = await db.query<{ order_status: string; mission_status: string }>(
      `select o.status as order_status, m.status as mission_status
       from public.orders o join public.delivery_missions m on m.order_id = o.id
       where o.id = $1`,
      [orderId],
    );
    assert.equal(afterInTransit.rows[0]?.order_status, "out_for_delivery");
    assert.equal(afterInTransit.rows[0]?.mission_status, "in_transit");

    await actAs(db, courierOneId, "authenticated");
    await db.query(
      `select public.courier_update_mission_position(
         $1, -18.8792, 47.5079, 12.5, 90.25, 4.1, now()
       )`,
      [missionId],
    );

    const ownPosition = await db.query<{
      latitude: number;
      longitude: number;
      accuracy_m: number;
    }>(
      "select * from public.courier_get_mission_position($1)",
      [missionId],
    );
    assert.equal(ownPosition.rows.length, 1);
    assert.equal(Number(ownPosition.rows[0]?.latitude), -18.8792);
    assert.equal(Number(ownPosition.rows[0]?.longitude), 47.5079);
    assert.equal(Number(ownPosition.rows[0]?.accuracy_m), 12.5);

    await db.query(
      `select public.courier_update_mission_position(
         $1, -18.1, 47.1, 25, null, null, now() - interval '1 minute'
       )`,
      [missionId],
    );
    const newestPosition = await db.query<{
      latitude: number;
      longitude: number;
      accuracy_m: number;
    }>(
      "select * from public.courier_get_mission_position($1)",
      [missionId],
    );
    assert.equal(Number(newestPosition.rows[0]?.latitude), -18.8792);
    assert.equal(Number(newestPosition.rows[0]?.longitude), 47.5079);
    assert.equal(Number(newestPosition.rows[0]?.accuracy_m), 12.5);

    await actAs(db, courierTwoId, "authenticated");
    await assert.rejects(
      () => db.query(
        "select public.courier_update_mission_position($1, -18.8792, 47.5079, 12.5, null, null, now())",
        [missionId],
      ),
      /Mission not found/i,
    );
    const crossCourierPosition = await db.query(
      "select * from public.courier_get_mission_position($1)",
      [missionId],
    );
    assert.equal(crossCourierPosition.rows.length, 0);
    await assert.rejects(
      () => db.query(
        "select * from public.delivery_positions",
      ),
      /permission denied/i,
    );

    await actAs(db, buyerId, "authenticated");
    const customerPosition = await db.query<{
      latitude: number;
      longitude: number;
      accuracy_m: number;
    }>(
      "select * from public.customer_get_mission_position($1)",
      [missionId],
    );
    assert.equal(customerPosition.rows.length, 1);
    assert.equal(Number(customerPosition.rows[0]?.latitude), -18.8792);
    const customerOrderPosition = await db.query<{
      mission_id: string;
      latitude: number;
    }>(
      "select * from public.customer_get_order_position($1)",
      [orderId],
    );
    assert.equal(customerOrderPosition.rows.length, 1);
    assert.equal(customerOrderPosition.rows[0]?.mission_id, missionId);

    await actAs(db, null, "anon");
    await assert.rejects(
      () => db.query(
        "select public.customer_get_mission_position($1)",
        [missionId],
      ),
      /permission denied|Courier access required|Customer/i,
    );
    await assert.rejects(
      () => db.query(
        "select * from public.delivery_positions",
      ),
      /permission denied/i,
    );

    await actAs(db, courierOneId, "authenticated");
    await assert.rejects(
      () => db.query(
        "select public.courier_update_mission_position($1, 91, 47.5079, 12.5, null, null, now())",
        [missionId],
      ),
      /Invalid position payload/i,
    );

    await actAs(db, courierOneId, "authenticated");
    await db.query(
      "select public.courier_update_mission_status($1, 'delivered')",
      [missionId],
    );
    await actAs(db, adminId, "authenticated");
    const afterDelivery = await db.query<{ order_status: string; mission_status: string; completed_at: string | null }>(
      `select o.status as order_status, m.status as mission_status, m.completed_at
       from public.orders o join public.delivery_missions m on m.order_id = o.id
       where o.id = $1`,
      [orderId],
    );
    assert.equal(afterDelivery.rows[0]?.order_status, "delivered");
    assert.equal(afterDelivery.rows[0]?.mission_status, "delivered");
    assert.ok(afterDelivery.rows[0]?.completed_at);
    const clearedCourierPosition = await db.query(
      "select * from public.courier_get_mission_position($1)",
      [missionId],
    );
    assert.equal(clearedCourierPosition.rows.length, 0);
    await actAs(db, buyerId, "authenticated");
    const closedCustomerPosition = await db.query(
      "select * from public.customer_get_mission_position($1)",
      [missionId],
    );
    assert.equal(closedCustomerPosition.rows.length, 0);

    await actAs(db, adminId, "authenticated");
    const transitions = await db.query<{
      from_status: string | null;
      to_status: string;
      source: string;
    }>(
      `select from_status, to_status, source
       from public.order_status_history
       where order_id = $1
       order by created_at, id`,
      [orderId],
    );
    assert.deepEqual(
      transitions.rows.map((row) => [row.from_status, row.to_status, row.source]),
      [
        [null, "confirmed", "customer"],
        ["confirmed", "prepared", "admin"],
        ["prepared", "assigned", "admin"],
        ["assigned", "out_for_delivery", "courier"],
        ["out_for_delivery", "delivered", "courier"],
      ],
    );

    await assert.rejects(
      () => db.query(
        "select public.admin_transition_order_status($1, 'refunded', null)",
        [orderId],
      ),
      /A reason is required/i,
    );
    await db.query(
      "select public.admin_transition_order_status($1, 'refunded', 'Client remboursé')",
      [orderId],
    );
    const refunded = await db.query<{ status: string }>(
      "select status from public.orders where id = $1",
      [orderId],
    );
    assert.equal(refunded.rows[0]?.status, "refunded");
    await assert.rejects(
      () => db.query(
        "select public.admin_transition_order_status($1, 'delivered', null)",
        [orderId],
      ),
      /Invalid order status transition/i,
    );

    await actAs(db, buyerId, "authenticated");
    const secondOrder = await db.query<{ order_id: string }>(
      `select * from public.create_authenticated_order(
         'Acheteur Test', '+261340000555', 'Lot II A, Antananarivo', 'Antananarivo',
         $1::jsonb, $2::uuid
       )`,
      [JSON.stringify([{ product_id: productId, quantity: 1 }]), secondOrderKey],
    );
    const secondOrderId = secondOrder.rows[0]?.order_id;
    assert.ok(secondOrderId);

    await actAs(db, adminId, "authenticated");
    await assert.rejects(
      () => db.query(
        "select public.admin_transition_order_status($1, 'cancelled', null)",
        [secondOrderId],
      ),
      /A reason is required/i,
    );
    await db.query(
      "select public.admin_transition_order_status($1, 'cancelled', 'Client annule avant préparation')",
      [secondOrderId],
    );
    const cancelled = await db.query<{ status: string }>(
      "select status from public.orders where id = $1",
      [secondOrderId],
    );
    assert.equal(cancelled.rows[0]?.status, "cancelled");
  } finally {
    await db.exec("reset role").catch(() => {});
    await db.close();
  }
});
