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
const sellerId = "22222222-2222-4222-8222-222222222222";
const secondSellerId = "33333333-3333-4333-8333-333333333333";
const buyerId = "44444444-4444-4444-8444-444444444444";
const rejectedApplicantId = "55555555-5555-4555-8555-555555555555";
const categoryId = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const orderKey = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";

async function actAs(db: PGlite, userId: string | null, role: "authenticated" | "anon") {
  await db.exec("reset role");
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [userId ?? ""]);
  await db.exec(`set role ${role}`);
}

async function insertSellerApplication(
  db: PGlite,
  userId: string,
  reference: string,
  businessName: string,
  phone: string,
) {
  await actAs(db, userId, "authenticated");
  const result = await db.query<{ id: string }>(
    `insert into public.seller_applications (
       reference, business_name, contact_name, phone, email, activity,
       product_types, origin_description, stock_capacity, pilot_zone,
       consent_given, consent_at, applicant_user_id
     ) values (
       $1, $2, 'Contact Test', $3, 'seller@opta.test', 'artisan',
       'Kits scolaires', 'Fabrication locale', 'Stock limité', 'Antananarivo',
       true, now(), $4
     ) returning id`,
    [reference, businessName, phone, userId],
  );
  return result.rows[0]?.id ?? "";
}

async function approveSellerApplication(db: PGlite, applicationId: string) {
  await actAs(db, adminId, "authenticated");
  await db.query(
    "select public.admin_update_partner_application('seller', $1, 'approved', null)",
    [applicationId],
  );
}

test("seller cycle: application, profile, product submission, admin validation and owner orders", async () => {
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
         ($2, 'seller@opta.test', '{"display_name":"Vendeur Test"}', '{}'),
         ($3, 'seller2@opta.test', '{"display_name":"Vendeur Deux"}', '{}'),
         ($4, 'buyer@opta.test', '{"display_name":"Acheteur Test"}', '{}'),
         ($5, 'rejected@opta.test', '{"display_name":"Candidat Refusé"}', '{}')`,
      [adminId, sellerId, secondSellerId, buyerId, rejectedApplicantId],
    );
    await db.query(
      "insert into public.categories (id, name, slug, is_active) values ($1, 'Kits', 'kits', true)",
      [categoryId],
    );

    const applicationId = await insertSellerApplication(
      db,
      sellerId,
      "VND-SELLER-1",
      "Atelier Vendeur",
      "+261340000111",
    );
    assert.ok(applicationId);

    const ownApplication = await db.query<{ count: number }>(
      "select count(*)::int as count from public.seller_applications",
    );
    assert.equal(ownApplication.rows[0]?.count, 1);
    await actAs(db, buyerId, "authenticated");
    const otherApplication = await db.query<{ count: number }>(
      "select count(*)::int as count from public.seller_applications",
    );
    assert.equal(otherApplication.rows[0]?.count, 0);

    await approveSellerApplication(db, applicationId);
    await actAs(db, sellerId, "authenticated");
    const sellerProfile = await db.query<{ seller_profile_id: string; role: string }>(
      "select seller_profile_id, role from public.profiles where id = $1",
      [sellerId],
    );
    const sellerProfileId = sellerProfile.rows[0]?.seller_profile_id;
    assert.ok(sellerProfileId);
    assert.equal(sellerProfile.rows[0]?.role, "seller");
    const sellerProfileRow = await db.query<{
      business_name: string;
      status: string;
      contact_name: string | null;
      phone: string | null;
    }>(
      `select display_name as business_name, status, contact_name, phone
       from public.seller_profiles where id = $1`,
      [sellerProfileId],
    );
    assert.equal(sellerProfileRow.rows[0]?.business_name, "Atelier Vendeur");
    assert.equal(sellerProfileRow.rows[0]?.status, "active");
    assert.equal(sellerProfileRow.rows[0]?.contact_name, "Contact Test");
    assert.equal(sellerProfileRow.rows[0]?.phone, "+261340000111");

    await db.query(
      "select public.seller_update_profile('Atelier Vendeur', 'Contact Test', '+261340000111', 'seller@opta.test', 'artisan', 'Kits scolaires', 'Fabrication locale', 'Stock limité', 'Profil complété')",
    );
    const updatedProfile = await db.query<{ notes: string | null }>(
      "select notes from public.seller_profiles where id = $1",
      [sellerProfileId],
    );
    assert.equal(updatedProfile.rows[0]?.notes, "Profil complété");

    const submission = await db.query<{ id: string }>(
      `select public.seller_save_submission(
         null, 'Kit vendeur test', 'Kit de test vendeur',
         'Description complète du kit vendeur test.',
         $1, 'kit', 'made_in_madagascar', 12000, 5
       ) as id`,
      [categoryId],
    );
    const submissionId = submission.rows[0]?.id;
    assert.ok(submissionId);

    const imageOne = `submissions/${sellerProfileId}/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.jpg`;
    const imageTwo = `submissions/${sellerProfileId}/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb.webp`;
    await db.query(
      `insert into storage.objects (bucket_id, name)
       values ('product-images', $1), ('product-images', $2)`,
      [imageOne, imageTwo],
    );
    await db.query(
      "select public.seller_add_submission_image($1, $2, 'Photo 1')",
      [submissionId, imageOne],
    );
    await db.query(
      "select public.seller_add_submission_image($1, $2, 'Photo 2')",
      [submissionId, imageTwo],
    );
    await db.query("select public.seller_submit_submission($1)", [submissionId]);

    await actAs(db, buyerId, "authenticated");
    await assert.rejects(
      () => db.query(
        "select public.admin_review_product_submission($1, 'needs_changes', 'Photo à revoir')",
        [submissionId],
      ),
      /Admin permission required/i,
    );

    await actAs(db, adminId, "authenticated");
    await db.query(
      "select public.admin_review_product_submission($1, 'needs_changes', 'Photo à revoir')",
      [submissionId],
    );
    await actAs(db, sellerId, "authenticated");
    const refused = await db.query<{
      status: string;
      findings: string;
      result: string;
    }>(
      `select s.status, q.findings, q.result
       from public.product_submissions s
       join public.quality_checks q on q.product_submission_id = s.id
       where s.id = $1
       order by q.created_at desc limit 1`,
      [submissionId],
    );
    assert.equal(refused.rows[0]?.status, "needs_changes");
    assert.equal(refused.rows[0]?.findings, "Photo à revoir");
    assert.equal(refused.rows[0]?.result, "needs_correction");

    await db.query(
      `select public.seller_save_submission(
         $1, 'Kit vendeur test', 'Kit de test vendeur',
         'Description complète et corrigée du kit vendeur test.',
         $2, 'kit', 'made_in_madagascar', 12000, 5
       )`,
      [submissionId, categoryId],
    );
    await db.query("select public.seller_submit_submission($1)", [submissionId]);

    await actAs(db, adminId, "authenticated");
    await db.query(
      "select public.admin_review_product_submission($1, 'approved', 'Validation administrative')",
      [submissionId],
    );
    await db.exec("reset role");
    const approved = await db.query<{
      status: string;
      product_id: string;
      name: string;
      published: string;
      cover: string;
      seller_profile_id: string;
    }>(
      `select s.status, s.product_id, p.name, p.status as published, p.cover_image_url as cover,
              p.seller_profile_id
       from public.product_submissions s
       join public.products p on p.id = s.product_id
       where s.id = $1`,
      [submissionId],
    );
    assert.equal(approved.rows[0]?.status, "published");
    assert.equal(approved.rows[0]?.published, "published");
    assert.equal(approved.rows[0]?.seller_profile_id, sellerProfileId);
    assert.match(approved.rows[0]?.cover ?? "", /^\/media\/[0-9a-f-]{36}$/);
    const productImages = await db.query<{ count: number }>(
      "select count(*)::int as count from public.product_images where product_id = $1",
      [approved.rows[0]?.product_id],
    );
    assert.equal(productImages.rows[0]?.count, 2);

    await actAs(db, null, "anon");
    const publicProduct = await db.query<{ count: number }>(
      "select count(*)::int as count from public.products where id = $1",
      [approved.rows[0]?.product_id],
    );
    assert.equal(publicProduct.rows[0]?.count, 1);
    const publicImageObject = await db.query<{ count: number }>(
      "select count(*)::int as count from storage.objects where bucket_id = 'product-images' and name = $1",
      [imageOne],
    );
    assert.equal(publicImageObject.rows[0]?.count, 1);
    const otherProductId = approved.rows[0]?.product_id;
    assert.ok(otherProductId);

    await actAs(db, sellerId, "authenticated");
    const protectedImageDelete = await db.query<{ count: number }>(
      `with deleted as (
         delete from storage.objects where name = $1 returning 1
       )
       select count(*)::int as count from deleted`,
      [imageOne],
    );
    assert.equal(protectedImageDelete.rows[0]?.count, 0);

    await db.exec("reset role");
    await db.query(
      "update public.products set status = 'suspended' where id = $1",
      [otherProductId],
    );
    await actAs(db, sellerId, "authenticated");
    const suspendedImageDelete = await db.query<{ count: number }>(
      `with deleted as (
         delete from storage.objects where name = $1 returning 1
       )
       select count(*)::int as count from deleted`,
      [imageOne],
    );
    assert.equal(suspendedImageDelete.rows[0]?.count, 0);
    await db.exec("reset role");
    await db.query(
      "update public.products set status = 'published' where id = $1",
      [otherProductId],
    );

    const secondApplication = await insertSellerApplication(
      db,
      secondSellerId,
      "VND-SELLER-2",
      "Second Atelier",
      "+261340000222",
    );
    await approveSellerApplication(db, secondApplication);
    await actAs(db, secondSellerId, "authenticated");
    await assert.rejects(
      () => db.query(
        "update public.products set price_mga = 1 where id = $1",
        [otherProductId],
      ),
      /permission denied/i,
    );
    await assert.rejects(
      () => db.query(
        "update public.product_submissions set title = 'Titre modifié' where id = $1",
        [submissionId],
      ),
      /permission denied/i,
    );
    const otherSubmissions = await db.query<{ count: number }>(
      "select count(*)::int as count from public.product_submissions",
    );
    const otherImages = await db.query<{ count: number }>(
      "select count(*)::int as count from public.product_submission_images",
    );
    const otherChecks = await db.query<{ count: number }>(
      "select count(*)::int as count from public.quality_checks",
    );
    assert.equal(otherSubmissions.rows[0]?.count, 0);
    assert.equal(otherImages.rows[0]?.count, 0);
    assert.equal(otherChecks.rows[0]?.count, 0);
    await assert.rejects(
      () => db.query(
        `insert into storage.objects (bucket_id, name)
         values ('product-images', $1)`,
        [`submissions/${sellerProfileId}/cccccccc-cccc-4ccc-8ccc-cccccccccccc.jpg`],
      ),
      /row-level security|violates/i,
    );
    await actAs(db, buyerId, "authenticated");
    await assert.rejects(
      () => db.query(
        `insert into storage.objects (bucket_id, name)
         values ('product-images', $1)`,
        ["products/dddddddd-dddd-4ddd-8ddd-dddddddddddd.jpg"],
      ),
      /row-level security|violates/i,
    );
    await actAs(db, secondSellerId, "authenticated");
    await assert.rejects(
      () => db.query(
        `select public.seller_save_submission(
           $1, 'Tentative', 'Test', 'Tentative de modification externe.',
           $2, 'individual', 'made_in_madagascar', 1000, 1
         )`,
        [submissionId, categoryId],
      ),
      /Submission not found/i,
    );

    const rejectedApplication = await insertSellerApplication(
      db,
      rejectedApplicantId,
      "VND-SELLER-3",
      "Atelier Refusé",
      "+261340000333",
    );
    await actAs(db, adminId, "authenticated");
    await db.query(
      "select public.admin_update_partner_application('seller', $1, 'rejected', 'Dossier incomplet')",
      [rejectedApplication],
    );
    await db.exec("reset role");
    const rejectedProfile = await db.query<{ role: string; seller_profile_id: string | null }>(
      "select role, seller_profile_id from public.profiles where id = $1",
      [rejectedApplicantId],
    );
    assert.equal(rejectedProfile.rows[0]?.role, "customer");
    assert.equal(rejectedProfile.rows[0]?.seller_profile_id, null);

    await actAs(db, buyerId, "authenticated");
    const order = await db.query<{ order_id: string; total_mga: number | string }>(
      `select * from public.create_authenticated_order(
         'Acheteur Test', '+261340000444', 'Antananarivo centre', 'Antananarivo',
         $1::jsonb, $2::uuid
       )`,
      [JSON.stringify([{ product_id: approved.rows[0]?.product_id, quantity: 1 }]), orderKey],
    );
    assert.equal(Number(order.rows[0]?.total_mga), 12000);

    await actAs(db, sellerId, "authenticated");
    const sellerOrders = await db.query<{
      order_reference: string;
      order_status: string;
      item_title: string;
      quantity: number;
      line_total_mga: number | string;
    }>("select * from public.seller_list_orders()");
    assert.equal(sellerOrders.rows.length, 1);
    assert.match(sellerOrders.rows[0]?.order_reference ?? "", /^OPTA-[A-F0-9]{16}$/);
    assert.equal(sellerOrders.rows[0]?.order_status, "confirmed");
    assert.equal(sellerOrders.rows[0]?.item_title, "Kit vendeur test");
    assert.equal(sellerOrders.rows[0]?.quantity, 1);
    assert.equal(Number(sellerOrders.rows[0]?.line_total_mga), 12000);

    await actAs(db, secondSellerId, "authenticated");
    const secondSellerOrders = await db.query<{ count: number }>(
      "select count(*)::int as count from public.seller_list_orders()",
    );
    assert.equal(secondSellerOrders.rows[0]?.count, 0);

    await actAs(db, sellerId, "authenticated");
    await assert.rejects(
      () => db.query(
        "update public.profiles set role = 'admin' where id = $1",
        [sellerId],
      ),
      /permission denied/i,
    );
    await assert.rejects(
      () => db.query(
        "select public.admin_update_user_profile($1, 'admin', null, null)",
        [sellerId],
      ),
      /Admin permission required/i,
    );
  } finally {
    await db.exec("reset role").catch(() => {});
    await db.close();
  }
});
