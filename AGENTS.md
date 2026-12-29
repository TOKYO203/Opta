# OPTA — instructions and handoff for AI agents

> This file is the operational entry point for every agent continuing OPTA. Read it before making changes. It records the current handoff as of 2026-12-29; re-verify every live GitHub, CI, Cloudflare and Supabase state before acting.

> **État courant — 29 décembre 2026 :** production au commit `37da016` (vitrine objectif 17 + correctif de récupération du mot de passe), Worker `opta` déployé, **18 migrations Supabase appliquées**, contact confidentialité officiel configuré et formulaires de pré-candidature actifs. Le premier administrateur (`onjaandrianantenainafetramandr@gmail.com`, user id `b57bc6a9-a2cc-48a9-b632-34a9551994e3`) a le rôle `admin` en base et son email est confirmé. Le propriétaire n'a pas encore finalisé la définition d'un nouveau mot de passe : le lien de récupération du 29 décembre a créé une session implicite mais le formulaire ne s'affichait pas (cause : repli Supabase sur la racine) ; **le correctif est déployé et testé, un nouvel email peut être demandé**. La production contient **9 catégories, 58 produits de démonstration, 58 images, 5 produits mis en avant et 0 produit réel**. Le lancement commercial reste **NO-GO** : les démos doivent être retirées et le checkout reste désactivé. Voir `docs/LAUNCH_STATUS.md` et `docs/PASSWORD_RECOVERY.md`.

> **Objectif 17 — 29 décembre 2026 (déployé) :** vitrine marketplace refondue (header/footer, accueil, catalogue filtré/trié/paginé, fiche produit, cartes produits), catalogue de démonstration de 58 produits fictifs dans 9 catégories avec 58 visuels CC0/PD, migration `20261229130000_marketplace_demo_catalogue.sql` et seed `supabase/seed/demo_catalogue.sql`. La migration et le seed sont appliqués en production et le Worker a été déployé par le run `52433973543` (commit `30cce52`). `npm run check` est vert (89 tests), les captures 1920/1440/1366/768/390/360 ne montrent aucun débordement horizontal, et les routes de production ont été vérifiées. Aucun changement de secret. Voir `docs/DEMO_CATALOGUE.md`.

## 1. Read first

1. `docs/DEVELOPMENT_GUARDRAILS.md` — authoritative development, merge, deployment and launch policy. If this file is not present on the current branch, retrieve it from the project documentation branch and preserve its rules.
2. `docs/LAUNCH_STATUS.md` — verified launch status; update it when evidence changes.
3. `docs/FREEBUFF_BRANCH_AUDIT.md` — security review of the Freebuff contribution, if present.
4. This file, then inspect the actual code and current CI before trusting any historical status below.

## 2. Product objective

Build OPTA as a complete, secure, tested marketplace before publishing the first commercial product. Scope includes authentication and accounts, catalogue, product detail, cart, checkout, orders, customer history/tracking, reviews, wishlist, seller onboarding and operations, administration, refunds and delivery/logistics.

The platform must be technically and operationally ready before the first product is published. The first product publication and opening of commercial operations remain subject to explicit final human approval.

## 3. Autonomy and approval boundaries

Agents may independently inspect, implement, test, document, commit, create branches and PRs, fix CI, and continue the roadmap. Agents may merge to `main` or deploy the OPTA Worker only when all guardrails and verification requirements are met.

Explicit owner approval is required before:
- applying any SQL migration to production Supabase;
- mutating, deleting, resetting or importing production data;
- creating, rotating, revealing or changing secrets/credentials;
- incurring paid-service costs or leaving free tiers;
- purchasing a domain or changing global DNS;
- touching Worker `optimus`, Supabase project `optimus`, or global Cloudflare subdomain `carabin`;
- activating real payment or delivery providers;
- publishing the first commercial product or opening the marketplace commercially.

## 4. Protected infrastructure and invariants

- Repository: `TOKYO203/Opta`.
- Public URL must remain `https://opta.carabin.workers.dev`.
- Hosting: Cloudflare Worker `opta`.
- Supabase OPTA project: `qnozqojflnbrbzphcbvb` (region `ap-south-1`).
- Never modify the separate Cloudflare Worker `optimus`.
- Never modify the separate Supabase project `optimus`.
- Never change global Cloudflare subdomain `carabin`.
- Stay on free service tiers unless explicit approval is obtained.
- Never commit or print secrets. Never put Supabase `service_role` credentials in browser code.
- Never invent product prices, stock, seller identity, origin, delivery promises, reviews, payment status or other commercial facts.
- Never apply production migrations without explicit approval.

## 5. Current workstream: Freebuff marketplace contribution

Primary integration PR:
- PR #9: https://github.com/TOKYO203/Opta/pull/9
- Head branch: `freebuff/61a76d6dd2bdf0c6f6bb8263`
- Base: `main`
- Last verified head commit before this handoff update: `1597813abb57bb55ed3bd891392610b8cb341a47` (`docs: record successful validation of current code state`). Last code commit: `3916000452a16ef18e4b3479340365e2a6155036`.
- Last verified comparison: 35 commits ahead and 2 behind `main`; branch is diverged.
- PR was open and draft. Re-check its current state before continuing.

Audit record:
- PR #8: https://github.com/TOKYO203/Opta/pull/8
- Branch: `audit/freebuff-marketplace-security`
- Report: `docs/FREEBUFF_BRANCH_AUDIT.md`
- Initial audit concluded NO-GO for merge/deployment until critical security and integrity issues were addressed.

Do not assume the historical commit, ahead/behind count, PR state or audit conclusions are still current. Re-fetch GitHub state.

## 6. Security work already committed on PR #9 (verify in code)

The following fail-closed changes were recorded in the PR branch:
- Supabase browser configuration reads runtime `SUPABASE_URL` and `SUPABASE_ANON_KEY`, validates HTTPS/host, and removes a fake hard-coded key.
- Auth cookies were hardened with HttpOnly, Secure and SameSite attributes; a refresh helper was added, but full refresh lifecycle integration was not yet verified.
- Admin and seller loaders check trusted `app_metadata` roles rather than user-editable `user_metadata`.
- Browser-side order creation is disabled; no untrusted client totals are accepted as completed orders.
- Public order lookup/tracking by reference or phone is disabled to avoid PII disclosure.
- Direct browser-side seller product writes are disabled.
- Unauthenticated review submission is disabled.
- Reviews/wishlist migration was hardened for authenticated ownership and RLS; it has not been applied to production.
- Login/register redirect response parsing was corrected.
- A TypeScript return-type mismatch in `createOrder` was corrected in commit `246dcaf9...`.

Important: fail-closed means the feature is intentionally unavailable, not complete. Do not re-enable a flow until its secure server implementation and tests exist.

## 7. Immediate next actions — execute in this order

### P0 — establish the exact current state
1. Fetch PR #9 metadata, current head SHA, base SHA, changed files, reviews and checks.
2. Compare the current head with `main`; identify the two missing base commits (or updated count) and inspect conflicts.
3. Fetch workflow runs for the exact current PR head SHA. Run `52265977986` passed install, dependency advisory reporting, typecheck/build/dry-run and SSR smoke test for documentation head `1bf5ed27697d196e7f86e24d4279b222c3f18d5b`, which includes the latest code commit `3916000452a16ef18e4b3479340365e2a6155036`. The subsequent change `1597813...` is documentation-only; no code changed after the successful run.
4. Obtain a successful current run for the actual head. If no workflow is triggered, inspect workflow configuration and use an available supported rerun/dispatch path. Never report green based on a run for an older SHA.

### P1 — complete the security/code audit
Review the full PR diff, not just the files already patched. At minimum inspect:
- `apps/web/app/lib/auth.ts`, `cart.ts`, `orders.ts`, `reviews.ts`, `wishlist.ts`;
- `apps/web/app/routes.ts`;
- `apps/web/app/routes/checkout.tsx`, `product-detail.tsx`, `account.tsx`, `register.tsx`, `login.tsx`, `forgot-password.tsx`, `cart.tsx`, `wishlist.tsx`;
- `apps/web/app/routes/admin-dashboard.tsx`, `seller-dashboard.tsx`, `seller-product-submission.tsx`;
- `apps/web/app/routes/order-confirmation.tsx`, `order-history.tsx`, `order-tracking.tsx`;
- `apps/web/app/components/site-header.tsx`, `apps/web/app/app.css`;
- `package.json`, `package-lock.json`, and all new/modified SQL migrations.

Check auth refresh/logout/session expiry, cookie scope, CSRF and Origin validation, redirect allowlisting, XSS, server-side authorization on every mutation, data ownership, input validation, error handling, route wiring, dependency integrity and accessibility. Add regression tests for every corrected defect.

### P2 — implement real server-side marketplace operations
Do not leave core marketplace features permanently disabled. Implement and test server-side endpoints/actions/RPCs with:
- order totals recalculated from trusted database catalogue prices;
- quantity, stock and product-status validation;
- atomic transaction semantics, idempotency and order-item price snapshots;
- controlled order/payment/delivery state transitions;
- customer authorization and privacy-safe tracking (authenticated ownership and/or verified OTP; never reference-only access);
- review submission bound to authenticated identity and verified purchase, with moderation and rate limits;
- seller actions requiring approved seller profile ownership and server-side role checks;
- admin authorization on every privileged endpoint/action, not only page loaders;
- safe error responses and audit events.

Inspect the existing schema and migrations before designing APIs. Prefer least-privilege server access and narrowly scoped database functions. Never expose service-role credentials to the browser.

### P3 — database and test strategy
- Build local/isolated Supabase migration and RLS tests; do not use production for experimentation.
- Validate grants, RLS policies, foreign keys, constraints, triggers, transaction behavior and rollback paths.
- Test anonymous, authenticated customer, seller, admin and cross-account access cases.
- Test duplicate submissions, stale prices, out-of-stock items, tampered totals, unauthorized status changes and PII enumeration.
- Keep production migrations unapplied until explicit owner approval.

### P4 — integrate, verify and release
1. Integrate the missing `main` commits without overwriting guardrails or project docs.
2. Resolve conflicts transparently; do not force-push destructively.
3. Run install, lint, typecheck, unit/integration, build, migration/RLS and E2E checks available in the repository.
4. Inspect the final diff and update the audit report and `docs/LAUNCH_STATUS.md`.
5. Keep PR #9 draft/NO-GO until P0/P1 are resolved and CI is green for the exact head SHA.
6. Merge only when all guardrails are met. Deploy only Worker `opta` after merge, checks and dry-run/smoke-test plan.
7. Do not apply production migrations or publish a product without explicit owner approval.

## 8. Supabase and Cloudflare configuration — historical verified facts

At the previous handoff:
- Cloudflare Worker `opta` had secrets named `SUPABASE_URL` and `SUPABASE_ANON_KEY` configured.
- The key configured was the publishable/anon key, not `service_role`.
- No secret value was committed to GitHub.
- No new Worker deployment had been performed.
- These variables being present did not prove that deployed code used them; the code changes had not yet been deployed.
- No production migration was applied for the marketplace operations or reviews/wishlist work.

Re-verify before relying on any of these facts. Never print secret values.

## 9. Required reporting format for every handoff

At the end of each work session, update this file and the relevant docs with:
1. **Verified starting state:** branch, PR, base/head SHAs, working tree if known.
2. **Changes made:** exact files and behavior.
3. **Commits:** SHA and message.
4. **Tests:** command/check, exact SHA tested, result, and evidence. Separate passed, failed, skipped and not-run.
5. **Security status:** remaining P0/P1/P2 risks and whether any feature remains fail-closed.
6. **Database/deployment status:** explicitly state whether production migration, data mutation, secret change or deployment occurred.
7. **Next actions:** ordered, actionable tasks with acceptance criteria.
8. **Human decisions required:** list only decisions that genuinely require owner approval.

Never say “done”, “fixed”, “tested”, “green”, “merged” or “deployed” without corresponding evidence. If a tool cannot inspect or modify something, state the limitation and provide the exact handoff needed by the next agent.

## 10. Definition of done

A feature is not complete merely because its UI exists. It is complete only when:
- the complete user journey works end to end;
- server-side authorization and data integrity are enforced;
- negative/security cases have regression tests;
- relevant automated checks pass on the exact candidate commit;
- docs and operational status are current;
- no protected-resource or approval boundary was crossed.

The marketplace is not launch-ready while checkout/order creation, secure tracking, seller operations, reviews or admin operations are disabled or untested. The first commercial product must remain unpublished until the owner gives final approval.

## 11. Session update — 2026-12-28

Verified PR #9 head after this session: `dd4dd6128bfbe17b202678d1bcba8da928f52d09`; code changes are through `3916000452a16ef18e4b3479340365e2a6155036`. Current compare: 33 ahead / 2 behind `main`. PR #9 remains open and draft. No merge, deployment, production migration, production data mutation or secret change occurred.

Changes on the branch:
- `apps/web/app/routes/forgot-password.tsx`: recovery request now executes in a server action; the Worker environment is no longer returned to the browser; public response is generic. The password-reset completion route/flow and end-to-end verification remain outstanding.
- `apps/web/app/routes/cart.tsx`: browser localStorage is read after client hydration; cart state now rerenders after quantity, remove and clear operations.
- `apps/web/app/routes/checkout.tsx`: browser cart hydration was corrected, then checkout was made explicitly unavailable while secure order creation remains disabled; no customer/payment form is displayed.
- `apps/web/app/lib/cart.ts`: localStorage payload is normalized and bounded; invalid item fields, excessive quantities, unsafe prices and non-HTTP(S) image URLs are rejected/normalized. Browser cart remains untrusted and must never determine authoritative order totals.
- `docs/LAUNCH_STATUS.md`: rewritten to reflect verified functional status and outstanding blockers.

CI evidence:
- Run `52265977986` succeeded for head `1bf5ed27697d196e7f86e24d4279b222c3f18d5b`, including the code changes through `3916000452a16ef18e4b3479340365e2a6155036`: install, dependency advisory reporting, typecheck/build/dry-run and SSR smoke test.
- The later commit `1597813...` only updates launch documentation; no application code changed after the successful run.
- Do not describe the latest head as green until a run for its exact SHA completes successfully.

Next 30-minute work block:
1. Obtain CI on exact latest head; fix any failures and re-run.
2. Integrate/review the two commits missing from `main`; inspect diffs before rebase/cherry-pick.
3. Continue auth hardening: refresh lifecycle, CSRF/Origin checks, reset completion and regression tests.
4. Add cart unit tests for malformed localStorage, duplicate IDs, quantity caps, invalid prices and update/remove/clear behavior.
5. Do not re-enable checkout before server-side price/stock validation, atomic transaction and idempotency are implemented and tested.

## 13. Authentication request-origin hardening — 2026-12-28

A further review found that the `sameOrigin` helper existed but was not enforced by state-changing authentication actions. The helper is now exported and enforced before parsing/submitting forms in:
- login action;
- registration action;
- account logout action;
- password-recovery action.

Cross-origin or origin-less POST requests fail closed. Login, registration and recovery return HTTP 403 JSON; logout redirects without clearing or changing the session. This complements SameSite cookies; it does not replace the need for full session refresh lifecycle, reset-password completion, rate limiting, and automated CSRF/session tests.

Commits:
- `d6c479caed3473145d5fc544f9ce274b67aaeb1e` helper export
- `9af3d02a437326212919bf724d2fc66e3c65b672` login
- `baa90c46a08529d4bd2e8a70adeface82d98550a` registration
- `10ef76d0cff67fddf9deedae931e26d4c04b10bd` logout
- `606c73d3a7e01d662187a67770dda7878c5d9ac8` password recovery

CI must be checked again on the latest branch head. No merge, production migration, or deployment performed.

## 12. Merge-readiness review — 2026-12-28

PR #9 was rechecked: open, draft, GitHub reports mergeable=true, current branch was 37 commits ahead / 2 behind main before the latest review fix. No submitted PR reviews or inline review threads were returned. CI run `52266203630` passed for head `84278002b86ab0f9908e0a71265174b01842b089`.

A further security issue was found in `supabase/migrations/20261227170000_add_reviews_and_wishlist.sql`: authenticated users had direct INSERT privilege and an RLS policy requiring only `auth.uid() = user_id`, allowing a signed-in user to create an unverified review without a completed purchase. The app's disabled UI was not sufficient protection because direct REST requests could bypass it.

Fix committed as `f58fa56d0620ec1a69b70a3a950e190306f2dbcb`: removed direct INSERT grant and insert policy. Review reads remain public; review writes stay closed until a server-side verified-purchase/moderation endpoint exists. No CI run was returned yet for this new head at handoff.

**Merge decision: HOLD.** Do not merge PR #9 yet. Required before merge:
1. CI green for exact head `f58fa56...`.
2. Resolve the 2-commit divergence from main and inspect resulting merge/rebase diff.
3. Complete independent security review of all 28 changed files, especially auth/session lifecycle, admin/seller mutation authorization, SQL/RLS, route actions, and privacy.
4. Obtain human review/approval; currently no review submissions or inline threads are recorded.
5. Keep checkout, order creation, review writes, seller submission, and reference-only tracking fail-closed.

GitHub's `mergeable=true` means only that GitHub sees no immediate merge conflict; it is not security approval or evidence that the PR is ready.


## 14. Session update — 2026-12-28 (PR #9 continuation)

Verified current PR head: `88f3077a8d322fbe85535d56338033ab629f8384`. PR #9 remains open and draft; GitHub reports `mergeable=true`. Compare against `main`: 51 commits ahead and 2 behind, still diverged. No review submissions or inline review threads are recorded.

Changes since the previous handoff:
- `apps/web/app/routes/account.tsx`: removed wording that instructed customers to track orders using a reference while reference-only tracking is disabled. Account now says secure tracking will be available once orders are enabled. Commit `2b53c91dc74cba52dc8da0031771f3179f2cdfa1`.
- `apps/web/app/routes/register.tsx`: aligned client and UI password minimum with server validation at 8 characters. Commits `b8987e094b1f9a33d51242423243f4f5db66dd01`.
- `apps/web/app/routes/login.tsx`: removed redirect based only on presence of an access-token cookie; cookie presence is not proof of a valid session. Removed now-unused import. Commits `0cd7d2e8e5076e349d81fb290b70c9e001c7e467` and `88f3077a8d322fbe85535d56338033ab629f8384`.

CI: run `52270623487` (workflow run #142) completed successfully on exact head `88f3077a8d322fbe85535d56338033ab629f8384`. Install, dependency advisory reporting, typecheck/build/dry-run, SSR smoke test, artifact preservation and job completion all succeeded.

Merge remains on HOLD. The two commits missing from main include the merged PR #6 visual refresh and related route/CSS/header/workflow changes. They overlap files also changed by PR #9 (notably app CSS, header, catalogue, route wiring and CI workflow). They must be integrated and their combined diff reviewed; GitHub `mergeable=true` alone is not enough. The available GitHub connector exposes no safe update-branch/rebase operation in this session, so no synthetic merge commit or force update was attempted.

Further audit findings / remaining work:
- Session refresh helper is not wired into loaders; authenticated routes still call `getUser` with access token only. Implement refresh and Set-Cookie propagation before session expiry handling is complete.
- Password reset request exists, but reset callback/completion flow is absent.
- No dedicated unit/integration test framework or scripts are configured in `apps/web/package.json`; current CI is build/typecheck/dry-run/SSR smoke, not behavioral security testing.
- Checkout/orders, seller writes, review writes, admin mutations, and reference-only tracking remain disabled or unimplemented. Keep fail-closed.
- No production migration, production data mutation, secret change, Worker deployment, merge, or product publication occurred.

Next steps: (1) integrate the two main commits with an actual branch update/rebase workflow, inspect conflicts and resulting diff; (2) implement refresh-aware session helper with response cookie propagation for account/admin/seller loaders and logout; (3) add reset completion route and security tests; (4) implement isolated DB/RLS tests and transactional order RPC/API; (5) only then consider merge after full human/security review.


## 15. 10-minute quality sprint — 2026-12-28

Verified changes on PR #9 branch:
- `apps/web/app/lib/reviews.ts` (`1583ab4d...`): public review query no longer selects or returns internal `user_id`; response rows are shape/rating/date validated, comments and display names bounded, maximum 100 reviews fetched, and aggregate rating ignores invalid values.
- `apps/web/app/lib/wishlist.ts` (`848cf371...`): browser wishlist is normalized, malformed values rejected, duplicate IDs removed, URL schemes limited to HTTP(S), strings/prices bounded, and list capped at 100 entries.
- `apps/web/app/routes/product-detail.tsx` (`1929b240...`, `eac6e1a9...`): removed duplicate unsafe wishlist storage code and reused shared normalizers; loader now returns only `SUPABASE_URL` and `SUPABASE_ANON_KEY` to the browser instead of the entire Worker env object. The anon key is public by design; no other Worker bindings/secrets are serialized.
- `supabase/migrations/20261227163000_add_partner_applications_and_operations.sql` (`de639c1c...`): enabled RLS on all ten operational tables, not only the two public application tables. Eight backend-only tables have no client policies and remain inaccessible to anon/authenticated; service/backend operations only. This intentionally may produce Supabase Security Advisor `rls_enabled_no_policy` notices for backend-only tables; document intent rather than adding permissive policies.

Supabase docs checked 2026-12-28: exposed-schema tables need both grants and RLS; RLS without policies blocks anon/authenticated. No production SQL executed and no migration applied.

At time of this update, PR #9 head is `de639c1c927e6b0fdb890947202350bab4f413f2`, 58 commits ahead / 2 behind `main`, still diverged and draft. GitHub Actions run for this exact head must be awaited and checked. No merge/deployment.

Important remaining gaps: no dedicated unit/E2E test runner in web package; auth refresh is not integrated into loader response cookie lifecycle; reset completion absent; transactional order API and server-side vendor/admin mutations absent. Do not claim 80% launch readiness. Maintain current operational fail-closed behavior.


## 16. Sprint follow-up — 2026-12-28

Additional verified code changes:
- `apps/web/app/routes/register.tsx` (`51461865...`): registration loader now verifies an existing access-token cookie with Supabase `getUser` before redirecting; stale/invalid cookies no longer block registration. Client-side password minimum and message aligned to 8 characters, matching server validation.
- `apps/web/app/routes/wishlist.tsx` (`1042ff53...`): zero MGA price is displayed as a valid price rather than being mistaken for a missing price.

Latest head: `1042ff536235c64bddc67f4faae454e0ff8251ab`. CI PR run `52271653767` (#151) has been queued for this exact head; result pending. Compare remains diverged: 62 commits ahead / 2 behind main. PR #9 remains draft and unmerged. No production action.


## 17. CI failure and correction — 2026-12-28

The first CI run after the quality sprint (`52271653767`, PR run #151) failed in TypeScript on `product-detail.tsx`: Cloudflare `Env` did not declare Supabase bindings and one review refresh still referenced the removed full `env` value. The job log was inspected. Corrected by narrowing the Worker runtime binding through a local structural type and using the allowlisted public Supabase config for every review read. Fix commit: `9b0dd324d0f2770fbad5ddc6519f7e147face88a`.

**Verification status:** this correction is not yet CI-verified. No new run was visible at the time of this note. Do not describe the sprint as green until a run for the corrected head completes successfully. Earlier run #151 also confirmed `npm ci` and `npm audit` (0 vulnerabilities) before the typecheck failure.


## 18. Authenticated order engine foundation — 2026-12-28

Added an unapplied migration `supabase/migrations/20261228100000_create_authenticated_orders.sql`:
- Adds nullable `orders.user_id` FK and `idempotency_key`, unique per authenticated user.
- Adds `create_authenticated_order(...)` SECURITY DEFINER RPC, callable only by `authenticated`; checks `auth.uid()`, input shape/limits, fixed pilot zone, idempotency key, and quantities.
- Locks published `products` rows in deterministic UUID order, reads authoritative price/name/origin from DB, checks stock, decrements stock and inserts immutable order item snapshots inside one PostgreSQL transaction. Any exception rolls back the entire function call.
- Aggregates duplicate product IDs, caps combined quantity at 99, caps cart lines at 50 and total at JS safe integer; creates COD order and audit event.
- No browser-supplied price/title/total is accepted. No public/anon execute grant.

Added `createAuthenticatedOrder` in `apps/web/app/lib/orders.ts` as a typed PostgREST RPC client. It sends only product IDs/quantities and customer fields, passes the user's access token, and parses a minimal response. Existing `createOrder` remains fail-closed; checkout route remains disabled. The new RPC client is not yet wired to a route.

**Critical validation status:** migration has not been applied to any database and has not been exercised against PostgreSQL; RPC integration has not been run. CI must validate TypeScript/build, but cannot validate SQL runtime semantics. Before enabling checkout: run migration in disposable Supabase/local PostgreSQL, add SQL tests for stock races, rollback, invalid payload, duplicate lines, replay/idempotency, and verify RLS/grants. Add rate limiting and refresh-aware sessions. No production migration/deployment.

Current PR #9 head at code change: `6f76f5685116f32a5f707900dc3387f3c760eb47`, 70 ahead / 2 behind main, draft and unmerged. CI run for this exact commit not yet returned at note time.


## 19. Order RPC security review and CI coverage — 2026-12-28

A follow-up review caught and corrected a malformed quantity-validation expression in the first draft of the new order migration before merge or production use. The migration was rewritten and re-reviewed. Current implementation pins `search_path = ''`, fully qualifies application tables, serializes same-user/idempotency-key retries with an advisory transaction lock, locks product rows in sorted order, validates quantities and aggregate limits, derives all commercial snapshots from `products`, and uses a 64-bit random UUID-derived reference token. No `gen_random_bytes` extension lookup remains.

Added pgTAP test file `supabase/tests/20261228100000_create_authenticated_orders.test.sql` (5 assertions): function is SECURITY DEFINER, empty search path pinned, anon cannot execute, authenticated can execute, unauthenticated execution rejected. These are local database tests and have NOT been run against a disposable PostgreSQL instance yet.

Updated `.github/workflows/opta-web-validation.yml` to trigger for `supabase/migrations/**` and `supabase/tests/**`, and added a static SQL security-contract check. Run `52274940203` (#163) passed all steps including the new static check, npm audit, typecheck/build/dry-run and SSR smoke test. It ran before the final reference-entropy-only tweak to the SQL migration; a fresh run for the latest head must be checked separately.

Read-only production inspection (project `qnozqojflnbrbzphcbvb`): public schema currently contains only `categories` and `products`; applied migration ledger contains only the four catalogue migrations. Security issue scan returned no warning-level findings. This confirms the operations/orders migrations have not been applied in production. Do not apply them during this sprint.

PR #9 remains draft and diverged from main (77 ahead / 2 behind at the latest code review); no merge, production migration or deployment.


## 20. Session refresh integration and CI correction — 2026-12-28

Added `resolveAuthUser(env, request)` to `apps/web/app/lib/auth.ts`: it verifies the access token, rotates a refresh token when necessary, verifies the rotated access token, returns both HttpOnly cookie headers, and clears stale cookies when resolution fails. Integrated into account, admin, seller dashboard, seller product submission and order-history loaders. Role checks remain based on server-controlled `app_metadata`. Login UI minimum password length now matches server policy (8 characters).

CI run #168 on commit `263e233...` failed in type generation because a raw `Response.json` return made React Router infer `useLoaderData` as `never`. Corrected account loader to use the router `data()` helper with a `Headers` object, preserving both Set-Cookie headers and typed loader data. Removed duplicate role-check lines introduced during protected-route migration.

CI run #173 is running for commit `ef852c1...` and includes the auth refresh changes. Await completion before treating these changes as verified. If it fails, inspect logs and fix before further integration.

Still not implemented: refresh-aware sessions on every possible authenticated action, rate limiting, password-reset completion route, PostgreSQL runtime execution of pgTAP, and checkout wiring. The order RPC remains in public schema as a restricted authenticated endpoint; review with Supabase advisors and consider moving privileged implementation to a non-exposed schema/Edge Function before production. SECURITY DEFINER is a privileged boundary and requires explicit review.

PR #9 remains draft, unmerged; no review submissions, no production migrations, no deployment. Current PR head before this documentation update: `ef852c1bd668e456259f3ef5876c1d05c515e6cf`.

## 21. Session update — intégration locale PR #9 + main (objectif 03)

**État vérifié au début de la session :**
- `main` : `22e3ead` (deux commits locaux au-dessus de `c3962b2`, non poussés) ;
- PR #9 : `9054e31`, branche `freebuff/61a76d6dd2bdf0c6f6bb8263` ;
- branche d'intégration locale : `integration/pr9-main` ;
- aucun accès de production utilisé, aucune migration ni aucun déploiement.

**Intégration :**
- `main` fusionné dans `integration/pr9-main` via le commit `e980c1a` ;
- merge sans conflit ; après le merge, la branche locale était en avance de 5 commits sur le head distant de la PR #9 ; les correctifs O3 font l'objet du commit suivant. Aucun push n'a été effectué.

**Corrections locales :**
- `supabase/migrations/20261227170000_add_reviews_and_wishlist.sql` : `SELECT` ramené aux colonnes publiques ; `user_id` n'est plus lisible par `anon`/`authenticated` ;
- `apps/web/app/lib/auth.ts` et `site-header.tsx` : ajout d'un cookie de hint UI non sensible `opta_session_hint` ; les tokens restent `HttpOnly` ; le header ne tente plus de lire le token d'accès ;
- suppression d'imports et paramètres morts révélés par `noUnusedLocals`/`noUnusedParameters` ;
- lien catalogue → détail produit, état d'erreur du détail, lecture du paramètre `:reference` sur la page de commande ;
- tests ajoutés : cookies de session, absence de lecture du token d'accès dans le header, contrats SQL avis/RLS ; smoke tests CI étendus aux nouvelles routes.

**Vérifications :**
- `npm ci` : OK ;
- `npm audit --audit-level=high` : 0 vulnérabilité ;
- `npm test` : 9 tests, 9 réussites ;
- `npm run check` : tests, typecheck, build et dry-run Wrangler réussis ;
- smoke SSR manuel : routes publiques et nouvelles routes en 200, redirections protégées en 302, route inconnue en 404, aucune erreur serveur dans le preview.

**Sécurité / fonctions fermées :**
- checkout, commandes, avis en écriture, soumission vendeur, suivi et administration restent fermés ou sans API opérationnelle ;
- la configuration Supabase publique (URL + clé anon) reste exposée au navigateur sur le détail produit pour la lecture des avis ; elle doit rester strictement publishable/anon ;
- les triggers qualité/remboursement de PR #5 ne sont pas encore intégrés.

**Production :** aucune migration, aucun changement de secret, aucun déploiement, aucun merge vers `main`.

**Suite :** pousser/faire relire la branche d'intégration si le propriétaire le souhaite, puis objectif 04 (authentification/session complète) et objectif 05 (RBAC/RLS). Voir `docs/OBJECTIF_03_INTEGRATION.md`.

## 22. Back-office administrateur — 28 décembre 2026

**Branche locale :** `feat/admin-backoffice`, créée depuis `integration/pr9-main` (`d083222`).
**Migration :** `supabase/migrations/20261228130000_admin_backoffice.sql` (non appliquée).
**Documentation :** `docs/ADMIN_BACKOFFICE.md`.

**Implémenté :**
- profils `public.profiles` liés à `auth.users`, trigger d'inscription et reprise des utilisateurs existants ;
- rôle administrateur vérifié côté serveur via le profil (pas `user_metadata`, pas de rôle navigateur) ;
- RLS admin en lecture sur les tables opérationnelles, RLS propriétaire sur les profils ;
- RPC de mutation `security definer` avec permissions explicites et journalisation `audit_events` ;
- back-office `/admin` avec navigation latérale et sections : tableau de bord, produits, commandes, utilisateurs, vendeurs, livreurs, catégories, demandes en attente, historique ;
- publication/suspension de produits, CRUD de catégories, gestion des rôles, décisions sur candidatures ;
- routes protégées par `requireAdmin` ; mutations protégées par `requireAdminAction` (même origine) ;
- session : le hint `opta_session_hint` est mis à jour depuis le profil au login, mais reste purement cosmétique ;
- tests SQL statiques et smoke SSR des redirections admin.

**Vérifications observées :**
- `npm test` : 13 tests, 13 réussites ;
- `npm run check` : tests, typecheck, build et dry-run Wrangler réussis ;
- `pglast` : les 8 migrations SQL sont syntaxiquement valides ;
- smoke SSR manuel : les 9 sections `/admin` redirigent en 302 vers `/connexion` sans session ; les routes publiques restent en 200.

**Limites :**
- lors du lot back-office, la migration n'avait pas été exécutée sur une instance PostgreSQL complète ; le test PGlite de la section 23 exécute désormais toutes les migrations et les RPC/RLS ;
- la première nomination d'admin doit être faite hors interface ;
- produits : liste et publication/suspension (la création/édition complète est livrée dans la section 23) ;
- commandes, demandes en attente et historique sont en lecture ; les candidatures se traitent dans Vendeurs/Livreurs ;
- décision qualité et fournisseurs restent hors périmètre ; le stock et les images sont couverts depuis par la section 23.

## 23. Publication de produits — 28 décembre 2026

**Branche locale :** `feat/product-publishing`.
**Migration :** `supabase/migrations/20261228140000_product_publishing.sql` (non appliquée).
**Documentation :** `docs/PRODUCT_PUBLISHING.md`.

**Implémenté :**
- éditeur `/admin/produits/nouveau` et `/admin/produits/:id` accessible depuis le tableau de bord et la liste des produits ;
- photos multiples avec envoi serveur vers le bucket Storage `product-images` (rendu privé par le lot images, section 24) et politiques d'écriture réservées aux administrateurs ;
- prix normal, réduction 0–90 %, prix courant et prix de référence calculés côté serveur ;
- catégorie, type, origine, stock, variantes avec stock et référence ;
- aperçu en direct dans le navigateur, puis validation et enregistrement serveur ;
- brouillon, publication immédiate, modification, dépublication (`approved`), archivage et suppression confirmée ;
- suppression définitive avec contrôle serveur `p_confirmed`, cascade des photos et variantes, audit ;
- reprise des anciennes `cover_image_url` dans `product_images` lors de la migration ;
- lecture publique des photos et variantes uniquement pour les produits publiés ;
- prix barré et remise sur le catalogue, galerie de photos et variantes sur la fiche produit ;
- RPC `admin_save_product`, `admin_get_product`, `admin_delete_product` avec permissions, `search_path = ''` et audit.

**Vérifications observées :**
- `npm test` : 18 tests, 18 réussites ;
- `npm run check` : tests, typecheck, build et dry-run Wrangler réussis ;
- `pglast` : les 9 migrations sont syntaxiquement valides ;
- `apps/web/tests/product-publishing-db.test.ts` : migrations appliquées dans PostgreSQL embarqué (PGlite) ; persistance produit, photos, variantes, remise, stock, RLS admin/client/anon, refus des RPC client, dépublication, suppression non confirmée refusée, suppression confirmée et cascade vérifiées ;
- smoke SSR : `/admin/produits/nouveau` et `/admin/produits/:id` renvoient 302 vers `/connexion` sans session.

**Limites :**
- variantes : nom, référence et stock uniquement ; pas de prix propre ni de sélection dans le panier ;
- le nettoyage des objets Storage retirés est traité par le lot images (section 24) ;
- pas de retraitement d'image (compression, recadrage, orientation) ;
- le test PostgreSQL local émule les schémas `auth` et `storage` de Supabase ; il ne valide pas le service Storage réel ;
- appliquer la migration avant de déployer ce code, car la lecture publique sélectionne les nouvelles colonnes.

**Production :** aucune migration, aucun bucket créé en production, aucune donnée modifiée, aucun secret changé, aucun déploiement.

## 24. Gestion professionnelle des images — 28 décembre 2026

**Branche locale :** `feat/product-image-management`.
**Migration associée :** `20261228140000_product_publishing.sql` (non appliquée, durcie).
**Documentation :** `docs/PRODUCT_IMAGE_MANAGEMENT.md`.

**Inspection :** la seule définition Storage trouvée dans le dépôt est celle de la migration non appliquée ; aucun bucket de production n'a été supposé exister ni créé. Le bucket est passé de public à privé dans la migration.

**Implémenté :**
- bucket `product-images` privé, limites 5 Mo et liste blanche JPEG/PNG/WebP/AVIF ;
- chemins `products/<uuid>.<extension MIME>` non prévisibles ;
- lecture publique par `/media/:imageId` uniquement pour les images de produits publiés ;
- lecture administrateur par `/media-admin/:imageId` ;
- politique Storage publique limitée aux objets liés à un produit publié via `is_published_product_image` ;
- éditeur d'images : ajout multiple, prévisualisation, retrait, image principale, réorganisation par flèches, erreurs de validation ;
- conservation des identifiants d'images existantes à la modification ;
- contrôles serveur d'appartenance, d'unicité et de fichier déjà rattaché ;
- nettoyage des objets Storage retirés après enregistrement et lors de la suppression d'un produit ;
- catalogue et fiche produit : galerie responsive, image principale, photos privées liées aux produits.

**Vérifications observées :**
- `npm test` : 20 tests, 20 réussites ;
- test PGlite : 9 migrations, bucket privé, politiques Storage, image principale, ordre, conservation des IDs, refus de rattacher un fichier déjà utilisé, RLS publique et dépublication ;
- `npm run check` : tests, typecheck, build et dry-run Wrangler réussis ;
- `pglast` : 9 migrations valides ;
- smoke SSR : `/media-admin/:id` redirige sans session ; `/media/:id` renvoie 404 pour un identifiant invalide ou sans configuration.

**Limites :**
- pas de glisser-déposer (réorganisation par boutons) ;
- pas de retraitement d'image ni d'édition d'alt individuel ;
- le service Supabase Storage hébergé n'est pas exercé par PGlite ;
- un arrêt brutal entre l'envoi et l'enregistrement peut laisser un objet orphelin ;
- appliquer la migration avant de déployer le code, car le bucket est rendu privé et de nouvelles colonnes/règles sont utilisées.

**Production :** aucune migration, aucun bucket créé ou modifié en production, aucune donnée modifiée, aucun secret changé, aucun déploiement.

## 25. Fil d'actualité d'accueil — 28 décembre 2026

**Branche locale :** `feat/home-feed`.
**Migration associée :** `20261228150000_home_feed_publication.sql` (non appliquée).
**Documentation :** `docs/HOME_FEED.md`.

**Implémenté :**
- page d'accueil transformée en fil marketplace : héros compact, recherche, catégories, fil de publications et pagination ;
- loader Supabase `loadHomeFeed` avec `status=eq.published`, recherche `ilike`, filtre catégorie, tri nouveauté/prix, `limit/offset` et compteur via `Content-Range` ;
- cartes produit avec image principale, catégorie, nom, description courte, prix, prix promotionnel, disponibilité, **Consulter** et **Ajouter au panier** ;
- états de chargement (squelettes), erreur avec **Réessayer**, base non configurée et fil vide ;
- design responsive 3/2/1 colonnes ;
- ajout au panier depuis le fil et mise à jour du compteur d'en-tête par événement client ;
- migration accordant `published_at` et `stock_quantity` en lecture publique et indexant le fil ;
- conservation des images privées via `/media/:id`.

**Vérifications observées :**
- `npm test` : 26 tests, 26 réussites ;
- `apps/web/tests/home-feed.test.ts` : recherche, catégorie, tri, pagination, compteur, erreur ;
- smoke SSR local avec un Supabase simulé : 12 publications, 9 cartes, page 2 à 3 cartes, filtre catégorie, tri prix, image média en 200, état d'erreur avec **Réessayer** ;
- `npm run check` : tests, typecheck, build et dry-run Wrangler réussis ;
- `pglast` : 10 migrations syntaxiquement valides.

**Limites :**
- recherche `ilike` non accent-insensible et sans plein texte ;
- pagination classique plutôt que chargement infini ;
- slug de catégorie inconnu/inactif ignoré ;
- validation avec un Supabase simulé local, pas contre le projet hébergé ;
- paiement et livraison restent hors périmètre.

## 26. Fiche produit — 28 décembre 2026

**Branche locale :** `feat/product-detail`.
**Migration associée :** `20261228160000_public_variant_stock.sql` (non appliquée).
**Documentation :** `docs/PRODUCT_DETAIL.md`.

**Implémenté :**
- `loadProductDetail` : validation du slug, requête `status=eq.published` + `slug`, contrôle du statut, du slug et de l'UUID retournés ;
- chargement des photos, variantes (avec stock public) et produits similaires de la même catégorie uniquement après validation ;
- réponse 404 générique pour produit absent ou non publié, sans requête sur ses données liées ;
- fiche complète avec en-tête/pied de page, fil d'Ariane, galerie, nom, description complète, prix et promotion, stock exact, variantes, quantité, ajout au panier, wishlist et produits similaires ;
- quantité validée par `parseProductQuantity` (entier, minimum 1, maximum `min(stock, 99)`) et contrôle contre le panier existant ;
- ajout au panier dans la quantité choisie ;
- avis en lecture seule : le formulaire d'écriture, qui échouait systématiquement, est remplacé par une mention de suspension ;
- migration accordant seulement `stock_quantity` en lecture publique sur les variantes publiées.

**Vérifications observées :**
- `npm test` : 32 tests, 32 réussites ;
- tests produit : statut/slug filtrés, brouillon refusé, slug invalide sans appel, produit absent générique, validation des quantités ;
- `npm run check` : tests, typecheck, build et dry-run Wrangler réussis ;
- `pglast` : 11 migrations syntaxiquement valides ;
- smoke SSR local avec Supabase simulé : fiche complète, galerie 2 images, promotion, stock 8, variantes 3/5, quantité max 8, similaires, image média en 200 ; brouillon et slug absent en 404 générique ; panne backend avec **Réessayer**.

**Limites :**
- les variantes sont informatives : la sélection de variante au panier et sa déduction dans la commande restent à implémenter ;
- similaires limités à la même catégorie, trois maximum ;
- validation de quantité côté navigateur ; le futur RPC de commande devra rester autoritaire ;
- formulaire d'avis retiré tant que l'écriture est fermée ;
- validation avec backend simulé, pas avec le projet Supabase hébergé.

## 27. Panier et commandes — 28 décembre 2026

**Branche locale :** `feat/checkout-orders`.
**Migrations associées :** `20261227163000_add_partner_applications_and_operations.sql`, `20261228100000_create_authenticated_orders.sql`, `20261228170000_order_history_owner_access.sql` (non appliquées).
**Documentation :** `docs/CART_AND_ORDERS.md`.

**Implémenté :**
- panier finalisé : ajout, quantités, retrait, vidage, persistance locale, résumé, total estimé, blocage des prix inconnus et compteur d'en-tête ;
- checkout complet derrière `OPTA_CHECKOUT_ENABLED === "true"` + configuration Supabase HTTPS ;
- loader/action checkout avec session rafraîchie, contrôle de même origine, formulaire client, zone pilote `Antananarivo` et paiement COD ;
- action serveur qui transmet uniquement `product_id` et `quantity` à `create_authenticated_order`, jamais les prix/totaux ;
- clé d'idempotence UUID générée côté navigateur, panier vidé seulement après succès serveur, redirection vers `/commande/:reference` ;
- page de confirmation qui n'affiche le détail que pour le propriétaire connecté ; sinon message générique sans fausse réussite ;
- `/historique-commandes` authentifié, lecture des commandes et lignes via RLS propriétaire, lien depuis le compte ;
- politique de lecture propriétaire sur `orders` et `order_items` (`20261228170000`) et `grant select` associé ;
- redirection de connexion interne sécurisée par allowlist ;
- pages panier/checkout/historique/confirmation avec en-tête et pied de page.

**Activation :** le checkout est volontairement **désactivé par défaut**. `OPTA_CHECKOUT_ENABLED` n'est pas défini. Blocages précis : migrations de commande non appliquées, rate limiting absent, test de concurrence multi-connexions non exécuté sur PostgreSQL hébergé, validation Supabase/Cloudflare non effectuée, aucune activation de prestataire de paiement.

**Vérifications observées :**
- `npm test` : 42 tests, 42 réussites ;
- `orders-db.test.ts` (PGlite) : commande authentifiée créée, total 22 500 MGA recalculé depuis la base, stock 5→3 et 2→1, rejeu idempotent sans double décrémentation, brouillon/stock insuffisant/quantité zéro refusés, anon refusé, propriétaire lit sa commande et ses deux lignes, autre utilisateur zéro ;
- `npm run check` : tests, typecheck, build et dry-run Wrangler réussis ;
- `pglast` : 12 migrations syntaxiquement valides ;
- smoke SSR sans configuration : `/checkout` indisponible sans bouton de confirmation, `/panier` rend les éléments de panier, `/historique-commandes` redirige vers la connexion, `/commande/OPTA-TEST` reste générique ;
- aucune commande de test n'est simulée dans l'interface.

**Limites :**
- pas de rate limiting de création de commandes ;
- concurrence protégée par verrous advisory et `for update`, vérifiée statiquement mais pas en exécution parallèle multi-connexions ;
- pas de sélection de variante dans le panier ou la commande ;
- panier local non partagé entre appareils ;
- suivi public par référence/téléphone toujours désactivé ;
- pas de paiement en ligne, remboursement ou logistique opérationnelle.

**Production :** aucune migration, aucune donnée modifiée, aucun secret changé, aucun déploiement.

## 28. Espace vendeur — 28 décembre 2026

**Branche locale :** `feat/seller-space`.
**Migrations associées :** `20261228180000_seller_space.sql`, `20261228181000_seller_publication_orders.sql` (non appliquées).
**Documentation :** `docs/SELLER_SPACE.md`.

**Implémenté :**
- candidature vendeur liée au compte connecté via `applicant_user_id`, avec politiques d'insertion anon/authenticated distinctes et lecture propriétaire ;
- approbation d'une candidature : profil vendeur actif créé, informations reprises de la demande, rôle `seller` et `seller_profile_id` rattachés automatiquement par trigger au compte lié ;
- profil vendeur modifiable via `seller_update_profile`, sans accès au rôle ni aux autres vendeurs ;
- brouillons produits avec catégorie, type, origine, prix, stock, photos privées, soumission à validation et correction/resoumission ;
- photos vendeur dans le bucket privé sous `submissions/<seller_profile_id>/...`, lues via `/media-submission/:imageId` protégé par session ;
- RPC vendeur `security definer` vérifiant le profil vendeur actif et l'appartenance de chaque fiche/image ;
- page `/vendeur/tableau-de-bord` : profil, publications, statuts, motifs de refus et commandes contenant les produits du vendeur ;
- page `/admin/demandes` : revue des soumissions, validation/publication, refus et demande de corrections avec motif ;
- validation administrative qui insère un contrôle qualité, crée le produit public, copie les images et lie le produit au vendeur ;
- lignes de commande enrichies de `product_id` et `seller_profile_id` ; RPC `seller_list_orders` sans identité ni adresse de l'acheteur ;
- RLS sur candidatures, profils vendeurs, soumissions, images, contrôles qualité et lignes de commande ; aucune écriture directe de rôle pour un vendeur.

**Vérifications observées :**
- `npm test` : 48 tests, 48 réussites ;
- cycle PGlite : candidature liée, approbation admin, profil vendeur, brouillon, photos, soumission, demande de correction, resoumission, validation administrative, produit public, commande du produit visible par le vendeur et pas par l'autre vendeur, rejet de candidature sans activation, refus des tentatives d'auto-attribution admin et de modification d'un autre vendeur ;
- `npm run check` : tests, typecheck, build et dry-run Wrangler réussis ;
- `pglast` : 14 migrations syntaxiquement valides ;
- smoke SSR : `/vendeur/tableau-de-bord` et `/vendeur/soumettre-produit` en 302 vers la connexion, `/media-submission/:id` en 404 sans session, candidature publique toujours accessible.

**Limites :**
- un candidat non connecté au moment du dépôt crée une candidature non liée ; l'activation du compte incombe alors à l'administration ;
- pas de vue de statut accessible avant approbation de la candidature ;
- pas de variantes vendeur, pas de paiement/remboursement/logistique vendeur ;
- le checkout de commande reste désactivé par défaut ;
- validation en PGlite/SSR local, pas contre le Supabase hébergé ;
- aucune migration, aucun bucket, aucune donnée de production ni déploiement modifiés.

**Production :** aucune migration, aucune donnée modifiée, aucun secret changé, aucun déploiement.

## 29. Livraisons et opérations de commande — 28 décembre 2026

**Branche locale :** `feat/delivery-operations`.
**Migration associée :** `20261228190000_delivery_operations.sql` (non appliquée).
**Documentation :** `docs/DELIVERY_OPERATIONS.md`.

**Implémenté :**
- candidature livreur liée au compte via `applicant_user_id`, politiques anon/authenticated distinctes et lecture propriétaire ;
- approbation administrative d'une candidature liée : rôle `courier` et `courier_application_id` rattachés par trigger, sans rétrograder un administrateur ;
- profil livreur modifiable via `courier_update_profile` ;
- `courier_list_missions()` limité au livreur courant, avec les détails nécessaires à la livraison et sans accès aux autres missions ;
- `courier_update_mission_status()` avec transitions séquentielles, possession de la mission, permissions et synchronisation des statuts de commande ;
- RLS de lecture des missions du livreur et de sa candidature ; absence d'accès direct du livreur aux commandes ;
- `/livreur/tableau-de-bord` : profil, missions actives, mise à jour du statut et historique des missions ;
- `/admin/commandes/:id` : détail, articles, mission, attribution de livreur, transitions de statut et historique ;
- attribution `admin_assign_delivery_mission` réservée aux administrateurs disposant de `orders.write` et `couriers.write`, uniquement vers un livreur approuvé, lié et actif ; une mission active n'est pas réattribuable à un autre livreur ;
- transitions administratives contrôlées : En attente (`draft`), Confirmée (`confirmed`), En préparation (`prepared`), Prête à expédier (`assigned`), En livraison (`out_for_delivery`), Livrée (`delivered`), Annulée (`cancelled`), Remboursée (`refunded`) ; motif obligatoire pour annulation/remboursement ;
- table `order_status_history` et trigger d'historisation : statut initial, transitions, source, auteur, motif ;
- permission `orders.write` ajoutée et labels de statut harmonisés ;
- aucun tarif de livraison, frais ou paiement simulé ; `cod_collected_mga`, `payment_method` et `total_mga` ne sont pas modifiés par les RPC de livraison.

**Vérifications observées :**
- `npm test` : 54 tests, 54 réussites ;
- test PGlite `delivery-db.test.ts` : candidature liée, activation, rejet, profil, commande transactionnelle, historique initial, permissions, attribution, non-réattribution d'une mission active, isolation des missions/commandes/historique, transitions de mission, synchronisation des statuts de commande, motif obligatoire, annulation et remboursement, rejeu interdit ;
- `npm run check` : tests, typecheck, build et dry-run Wrangler réussis ;
- `pglast` : 15 migrations syntaxiquement valides ;
- smoke SSR : `/livreur/tableau-de-bord` et `/admin/commandes/:id` redirigent sans session, `/livreurs/candidature` reste accessible.

**Limites :**
- migration non appliquée et aucun test contre le Supabase hébergé ;
- pas de notifications temps réel, de suivi GPS, de preuve photo/signature ;
- pas de tarif de livraison ni de paiement en ligne ;
- le profil livreur reste dans `courier_applications` (pas de table `courier_profiles`) ;
- un compte porte un rôle applicatif principal ; vendeur et livreur ne cumulent pas les deux espaces ;
- l'historique des statuts de commande est réservé à l'administration ;
- checkout toujours désactivé par défaut.

**Production :** aucune migration, aucune donnée modifiée, aucun secret changé, aucun déploiement.

## 30. Audit de sécurité et non-régression — 28 décembre 2026

**Branche locale :** `feat/security-audit`.
**Migration associée :** `20261228200000_security_hardening.sql` (non appliquée).
**Documentation :** `docs/SECURITY_AUDIT.md`.

**Corrections issues de l'audit :**
- les médias produits vendeur publiés utilisent des chemins `submissions/...` ; les routes `/media/:id` et `/media-admin/:id` acceptent désormais les chemins produits `products/...` et vendeur `submissions/...` via `isProductMediaStoragePath` (les suppressions Storage admin restent limitées aux chemins `products/...`) ;
- la suppression Storage vendeur ne peut plus cibler un objet référencé par `product_images`, y compris pour un produit suspendu/dépublié : helper `is_any_product_image_path()` en `SECURITY DEFINER` et politique remplacée par la migration de durcissement ;
- la déconnexion résout/renouvelle une session expirée avant de révoquer le jeton serveur (`revokeCurrentSession`) ;
- les erreurs inattendues du parcours livreur sont renvoyées de façon générique.

**Tests ajoutés ou renforcés :**
- `security-access.test.ts` : renouvellement de session, cookies tournés, jeton de rafraîchissement invalide, déconnexion après renouvellement, client refusé sur `/admin`, action admin cross-origin refusée, gardes statiques des loaders/actions admin et de toutes les actions de route ;
- `orders-db.test.ts` : dernier article entre deux clients, rejeu idempotent, échec multi-lignes sans décrément partiel ;
- `seller-db.test.ts` : modification directe du produit d'un autre vendeur refusée, suppression Storage refusée pour un vendeur étranger, un client, une image publiée et une image de produit suspendu ;
- `product-images.test.ts` : chemins médias admin/vendeur et route publique `/media/:id` sur un chemin `submissions/...` ;
- `sql-contracts.test.ts` : RLS de tous les tables publiques, `search_path` de toutes les fonctions `SECURITY DEFINER`, seules fonctions exécutables par anon/public, protection de suppression des images produits.

**Vérifications observées :**
- `npm test` : 67 tests, 67 réussites ;
- `npm run typecheck` : réussi ;
- `npm run build` : réussi ;
- `npm run check` : tests, typecheck, build et dry-run Wrangler réussis ;
- `npm audit --audit-level=high` : 0 vulnérabilité ;
- `pglast` : 16 migrations syntaxiquement valides ;
- smoke SSR : routes protégées en 302, `/media-submission/:id` et `/media/:id` en 404 sans session, `/livreurs/candidature` accessible, `/healthz` en 200 ;
- aucun framework E2E automatisé n'est installé ; aucun serveur PostgreSQL externe, `psql` ou Docker n'est disponible ; les tests PostgreSQL exécutés sont PGlite ; le fichier pgTAP n'a pas été exécuté.

**Vulnérabilités connues non traitées :**
- aucune vulnérabilité critique ou haute confirmée non traitée dans le périmètre audité ;
- limites résiduelles documentées : rate limiting applicatif absent, concurrence multi-connexions non exécutée sur PostgreSQL réel, validation Supabase/Storage hébergés non effectuée, migrations non appliquées, réinitialisation de mot de passe incomplète, checkout désactivé.

**Production :** aucune migration, aucune donnée modifiée, aucun secret changé, aucun déploiement, aucun push.

## 31. Revue produit finale et finitions — 28 décembre 2026

**Branche locale :** `feat/final-polish`, créée depuis `feat/security-audit` (`540bfed`).
**Commit de code :** `5351fc26fe52821aee43a92c2f885b62b1384e0b`.
**Documentation :** `docs/FINAL_PRODUCT_REVIEW.md` ; `docs/LAUNCH_STATUS.md` mis à jour.

**Corrections livrées :**
- recherche mobile du fil et du catalogue sans `flex-basis` interprété comme hauteur ;
- actions de fiche produit sans hauteur artificielle en mobile ;
- catalogue : rupture de stock et prix inconnu bloqués, disponibilité affichée, doublon de compteur de panier supprimé ;
- état visuel des boutons désactivés et libellés `Indisponible` / `Prix à confirmer` sur le fil, le catalogue et la fiche produit ;
- en-tête : panier et liens de session dans le menu mobile, menu long défilable, navigation large repliée jusqu'à 1024 px inclus ;
- wishlist, compte et suivi dotés de l'en-tête/pied de page communs ; wishlist et suivi remis en forme ;
- formulaires d'authentification : labels associés, erreurs annoncées ; consentement des candidatures dans un flux lisible ; message d'inactivité neutre ;
- filtres du catalogue avec `aria-pressed`, nettoyage des anciens styles du héros d'accueil et du compteur de panier redondant.

**Vérifications observées :**
- `npm test` : 78 tests, 78 réussites, 0 échec, dont 11 tests `final-polish.test.ts` ;
- `npm run check` : tests, typecheck, build et `wrangler deploy --dry-run` réussis ;
- `npm audit --audit-level=high` : 0 vulnérabilité ;
- `pglast` : 16 migrations syntaxiquement valides ;
- smoke SSR : 20 routes (14 en 200, 5 protégées en 302, 1 inconnue en 404) ;
- audit de liens : 17 ancres internes sur 15 pages, toutes en 200 ;
- audit DOM sur 15 pages : aucun bouton/lien sans nom accessible, aucun champ sans label, aucune image sans `alt`, aucun identifiant dupliqué, un `main` et un `h1` par page ;
- revue visuelle locale en 390, 768, 1024, 1025 et 1440 px avec données simulées, navigation longue de session administrateur et menu mobile long vérifiés.

**Sécurité et limites :**
- aucune nouvelle frontière de sécurité modifiée ; les limites documentées restent valables (rate limiting absent, concurrence multi-connexions non exécutée sur PostgreSQL réel, réinitialisation de mot de passe incomplète, un rôle applicatif principal par compte) ;
- checkout toujours désactivé par défaut, migrations non appliquées, Supabase/Storage hébergés non validés ;
- pages protégées non exercées visuellement avec de vraies sessions ; formulaires d'authentification non rendus dans la preview locale non configurée ;
- panier local non autoritaire : des ajouts répétés peuvent dépasser le stock local, la RPC de commande restant la source de vérité ;
- variantes informatives uniquement ; aucun framework E2E automatisé ; la revue visuelle CDP est ponctuelle et non versionnée.

**CI et PR :**
- PR #9 toujours ouverte et draft ; head distant `9054e31a6a83e66a0a92958776b40461abb53d0f` ; dernière CI vérifiée : run `52276571721`, réussie sur ce head ;
- la branche locale `feat/final-polish` n'est pas poussée et ne fait pas partie de la PR #9 ; elle contient les lots O4 à O12.

**Production :** aucun push, merge, déploiement, changement de secret ou migration de production.

**Actions suivantes :**
1. Pousser la branche locale et ouvrir une PR ou mettre à jour la PR cible après accord du propriétaire.
2. Faire exécuter la CI sur le SHA exact de la branche une fois poussée.
3. Faire relire les changements de finition et le rapport `docs/FINAL_PRODUCT_REVIEW.md`.
4. Conserver checkout fermé, migrations non appliquées et aucune publication commerciale jusqu'aux validations et autorisations humaines.

**Décisions humaines requises :** push/PR, merge, déploiement, application de migrations, activation du checkout et publication commerciale.

## 32. Complément panier et wishlist — 28 décembre 2026

**Branche locale :** `feat/final-polish`.
**Commit de code :** `7a97c1bda14bd079de4e735bee7564d8263e5bb4`.
**Documentation :** `docs/FINAL_PRODUCT_REVIEW.md` et `docs/LAUNCH_STATUS.md` complétés.

**Revue effectuée :**
- états remplis du panier et de la wishlist vérifiés en 390 et 1440 px avec des données locales simulées ;
- absence de débordement horizontal confirmée ;
- liens de produit et libellés des actions de retrait vérifiés dans le DOM.

**Corrections livrées :**
- ajout d'un slug produit validé et rétrocompatible aux articles du panier local et de la wishlist ;
- titres des articles du panier et de la wishlist reliés à `/catalogue/:slug` ;
- boutons de retrait avec libellés accessibles (`Retirer … du panier`, `Retirer … de la wishlist`) et style de danger cohérent ;
- placeholder d'image du panier réduit pour ne plus être tronqué en 64/80 px ;
- bouton du panier vide redirigé vers `/catalogue` ;
- tests de validation du slug et de câblage des liens.

**Vérifications observées :**
- `npm test` : **80 tests, 80 réussites, 0 échec**, dont 13 tests `final-polish.test.ts` ;
- `npm run check` : tests, typecheck, build et `wrangler deploy --dry-run` réussis ;
- `npm audit --audit-level=high` : 0 vulnérabilité ;
- smoke SSR : 20 routes, aucun résultat inattendu ;
- liens générés : `/catalogue/kit-scolaire-complet`, `/catalogue/trousse-raphia`, `/catalogue/cahier-notes` sur les états remplis.

**Limites :**
- les anciens articles stockés sans slug restent affichés sans lien de fiche produit ;
- les limites précédentes sont inchangées : checkout fermé, migrations non appliquées, panier local non autoritaire, variantes informatives, absence de framework E2E.

**Production :** aucun push, merge, déploiement, changement de secret ou migration. PR #9 inchangée.

## 33. Mise en production et déploiement — 28 décembre 2026

**Release :**
- PR [#10](https://github.com/TOKYO203/Opta/pull/10) fusionnée dans `main` au commit `9f029d7f6602cd53428818275ae508f43cb285a2` ; commit de correction du contrôle de déploiement `fdc663d40d5620d14e280c9c7268d40c358307c4`.
- Déploiement production `52376358784` réussi sur `main` : `npm run check`, `wrangler deploy` et vérification des routes publiques.
- Le premier run `52375883950` avait déployé le Worker mais échoué sur un ancien marqueur de la page d'accueil (« Le quotidien »), remplacé par « Le fil des nouveautés ».

**Migrations Supabase :**
- **17 migrations appliquées** ; le ledger de production est aligné sur les 17 versions locales.
- Les 12 migrations auparavant en attente, la correction de parité de `admin_save_product` et la migration `20261228210000_harden_trigger_function_grants.sql` sont en place.
- Advisors : 1 fonction `anon` intentionnelle (`is_published_product_image`), 27 fonctions authentifiées contrôlées par permissions, 13 politiques RLS permissives cumulées ; health sans problème.

**État de production :**
- site public en ligne et routes publiques vérifiées ;
- 1 utilisateur Auth (`onjaandrianantenainafetramandr@gmail.com`, invité, email non vérifié), 1 profil administrateur, 0 catégorie, 0 produit ;
- contact confidentialité officiel `fondationoptimus@gmail.com` configuré ; formulaires de pré-candidature actifs ;
- checkout désactivé (`OPTA_CHECKOUT_ENABLED` absent), suivi public suspendu ;
- aucun secret Cloudflare modifié et aucune donnée commerciale inventée.

**Vérifications :**
- `npm test` : 84 tests, 84 réussites, 0 échec ;
- `npm run check` : réussi ;
- `npm audit --audit-level=high` : 0 vulnérabilité ;
- `pglast` : 17 migrations valides ;
- CI PR #10 : run `52375570066` réussi sur `7bdbec88599c2b7306ea68bc8d5624bf0880b6ba`.

**Actions suivantes avant lancement commercial :**
1. Faire accepter l'invitation et vérifier l'email du premier administrateur.
2. Tester la connexion, le back-office et le cycle produit de validation.
3. Créer les catégories et produits, puis valider le catalogue et les fiches avec des images et comptes réels.
4. Valider l'authentification, les espaces vendeur/livreur et le Storage hébergé.
5. Tester le checkout en environnement isolé avec concurrence, idempotence, rate limiting et session rafraîchie avant activation.
6. Finaliser la réinitialisation de mot de passe et la couverture E2E.

**Décisions humaines requises :** acceptation de l'invitation, validation du back-office, données commerciales, activation du checkout et publication commerciale.

## 34. Objectif 15 — initialisation du premier administrateur — 28 décembre 2026

**Configuration :**
- `OPTA_PRIVACY_CONTACT = "fondationoptimus@gmail.com"` ajouté dans `apps/web/wrangler.toml`, déployé ; formulaires vendeur/livreur actifs et contact affiché sur `/confidentialite`.
- `site_url` Supabase Auth : `https://opta.carabin.workers.dev` ; `uri_allow_list` : `https://opta.carabin.workers.dev,https://opta.carabin.workers.dev/**`.
- Nouveau parcours `/definir-mot-de-passe` et helper `setPasswordWithSession` ; `/mot-de-passe-oublie` pointe vers ce parcours. Commits `647c04b` (contact) et `a3f0a95` (parcours mot de passe), déploiements `52384871964` et `52386450068`.

**Premier administrateur :**
- Invitation envoyée à `onjaandrianantenainafetramandr@gmail.com` (user id `b57bc6a9-a2cc-48a9-b632-34a9551994e3`, `invited_at` `2026-12-28T21:13:01Z`), `email_confirmed_at` encore `null`.
- `app_metadata.role = "admin"` et `profiles.role = "admin"` ; un seul admin ; audit `admin.bootstrap` créé.
- Tests de sécurité : RPC admin refusée en non-admin (`42501: Admin permission required`), mise à jour directe de `profiles` refusée (`42501: permission denied`), permissions admin confirmées pour le compte promu.
- `npm test` : 84 réussites ; CI `52386232223` verte ; tests et build validés avant déploiement.

**En attente :** acceptation de l'invitation et définition du mot de passe par le propriétaire, puis validation réelle de la connexion, du back-office et du cycle produit de test. Aucun mot de passe n'a été créé ou partagé ; `service_role` n'a jamais été affichée.

## 35. Objectif 17 — marketplace, catalogue de démonstration et refonte vitrine — 29 décembre 2026

**État de départ vérifié :** `main` au commit `679a078` (dernier déploiement production connu), 17 migrations appliquées en production, 0 catégorie et 0 produit publié. Le lot ci-dessous a été validé localement, puis **la migration, le seed et le déploiement ont été autorisés explicitement et exécutés le 29 décembre 2026**.

**Refonte vitrine :**
- `site-header.tsx` : header sur deux niveaux (barre utilitaire, logo, recherche centrale, compte/commandes/panier, navigation catégories dynamique depuis `loadHeaderCategories`, menu mobile).
- `site-footer.tsx` : footer à quatre colonnes avec catégories dynamiques.
- `home.tsx` : introduction discrète, recherche, notice démonstration, nouveautés, sélection, catégories, offres et catalogue général ; sections alimentées par `loadMarketplaceHome`.
- `catalogue.tsx` : recherche serveur, filtres catégorie/prix/disponibilité, tris réels, pagination et filtres mobiles ; `loadCataloguePage`.
- `product-card.tsx` : carte produit commune au fil, au catalogue et aux produits similaires ; badges Démo/promotion, disponibilité, ajout panier.
- `product-detail.tsx` : catégorie, vendeur public, notice démo, galerie, panier et similaires ; les avis ne s'affichent que s'il en existe.
- `marketplace.css` : couche design marketplace (palette vert profond/neutre, typographie sans-serif, grille 5/4/3/2 colonnes, responsive 1024/768/390/360).

**Catalogue de démonstration :**
- migration `supabase/migrations/20261229130000_marketplace_demo_catalogue.sql` : `is_demo`, `is_featured`, RPC `admin_set_product_flags`, RPC `admin_delete_demo_products`, trigger `prevent_demo_product_order`, RPC publique `public_seller_display_name` limitée aux vendeurs actifs avec produit publié.
- seed `supabase/seed/demo_catalogue.sql` et manifeste `supabase/seed/demo_catalogue.json` : 9 catégories, 58 produits fictifs, 58 images, 5 produits mis en avant, 4 produits en rupture.
- 58 fichiers `apps/web/public/demo/*.jpg` (1000 × 1000), générés par `scripts/build_demo_catalogue.py` depuis des fichiers Wikimedia Commons CC0/domaine public ; crédits dans `docs/DEMO_CATALOGUE_ASSETS.md`.
- Back-office : filtre Nature, badges Démo/Mis en avant, encart de suppression massive avec confirmation, panneau Options d'affichage sur la fiche produit.
- Nettoyage avant lancement : voir `docs/DEMO_CATALOGUE.md`.

**Validation observée :**
- `npm run check` : **89 tests, 89 réussites, 0 échec**, typecheck, build et `wrangler deploy --dry-run` réussis.
- `apps/web/tests/demo-seed-db.test.ts` : migrations + seed exécutés deux fois dans PGlite, compteurs et idempotence vérifiés.
- `apps/web/tests/product-publishing-db.test.ts` : flags, permissions, lecture publique et suppression massive sans toucher aux produits réels.
- `apps/web/tests/orders-db.test.ts` : commande d'un produit de démonstration refusée, stock inchangé.
- `pglast` : 18 migrations + seed syntaxiquement valides.
- Vérification visuelle locale avec Supabase simulé : 1920/1440/1366/768/390/360, aucun débordement horizontal ; grilles 5/5/5/3/2/2 (accueil) et 4/3/2 (catalogue) ; menu mobile, ajout panier, filtre catégorie et recherche testés.
- Captures avant/après : `.tmp-opta-screens/objectif17/`.
- Production : migration 18 appliquée (ledger `20261229130000`), seed appliqué (9 catégories, 58 démos, 58 images), Worker déployé par le run `52433973543` (commit `30cce52`) ; validation, déploiement et vérification des routes publiques réussis. Le run initial `52433419838` avait déployé le Worker mais échoué à la vérification transitoire des routes ; le redéploiement `52433973543` est vert.

**Production :** 18 migrations appliquées, seed de démonstration appliqué, Worker `opta` redéployé, 58 produits `is_demo = true` visibles, 0 produit réel. Aucun secret modifié.

**Décisions humaines requises :**
1. Définir le mot de passe du compte administrateur avec le lien de récupération.
2. Avant lancement commercial : retirer les produits et visuels de démonstration, publier des produits réels et valider le checkout séparément.

## 36. Correctif récupération du mot de passe — 29 décembre 2026

**Symptôme vérifié :** le lien de récupération Supabase arrivait sur la racine du site au lieu de `/definir-mot-de-passe`. Les journaux Auth montrent que `/auth/v1/verify` a accepté le jeton (`login_method: implicit`, 29 décembre 09:30:53 UTC) avec `redirect_to=https://opta.carabin.workers.dev`, puis une seconde ouverture a échoué avec `One-time token not found`. Le fragment `type=recovery` se trouvait donc sur l'accueil, où l'ancien code ne le lisait pas.

**Correctif (commit `37da016`) :**
- `apps/web/app/lib/recovery.ts` : lecture des fragments/requêtes Auth, détection des jetons `recovery`/`invite` et des erreurs, messages explicites ;
- `apps/web/app/components/auth-recovery-redirect.tsx`, monté dans `root.tsx` : redirige tout fragment de récupération arrivé sur une autre page vers `/definir-mot-de-passe` ;
- `set-password.tsx` : retire le fragment de l'URL, affiche le formulaire seulement avec des jetons valides, gère les liens expirés/déjà utilisés avec un lien « Demander un nouveau lien », et renvoie une récupération réussie vers `/connexion?reset=success` sans créer de session automatique ;
- `login.tsx` : message de succès après définition du mot de passe ;
- `auth.ts` : `requestPasswordRecovery` centralise `/auth/v1/recover` avec le `redirect_to` dédié ; `setPasswordWithSession` reste l'appel `PUT /auth/v1/user` avec `Authorization: Bearer <access_token>`.

**Validation observée :**
- `npm run check` : **94 tests, 94 réussites, 0 échec**, typecheck, build et `wrangler deploy --dry-run` réussis.
- Tests ajoutés dans `security-access.test.ts` : `redirect_to` dédié, redirection du fragment depuis la racine, message de lien expiré, montage racine, succès vers la connexion, absence d'auto-connexion en récupération.
- Test de production avec un compte de test (rôle client, créé puis supprimé) : connexion → fragment de récupération sur la racine → `/definir-mot-de-passe` avec formulaire et URL sans jeton → nouveau mot de passe → `/connexion?reset=success` sans cookie de session → connexion réussie avec le nouveau mot de passe → message explicite pour un fragment `otp_expired` et lien de renouvellement. Seul le compte administrateur reste en base.
- Validation GitHub `52503787301` et déploiement `52503825816` réussis (Worker `opta`, commit `37da016`). Aucun changement de rôle, aucun secret modifié, OPTIMUS non touché.

**Note de configuration :** le correctif applicatif gère le repli de Supabase sur la racine. Pour que l'email arrive directement sur `/definir-mot-de-passe`, ajouter cette URL aux Redirect URLs Supabase Auth (procédure dans `docs/PASSWORD_RECOVERY.md`). Ce n'est pas nécessaire au fonctionnement actuel.

**Décisions humaines requises :** demander un nouvel email de récupération (l'ancien lien est consommé) et définir le nouveau mot de passe ; poursuivre le nettoyage des démos et la validation du checkout avant lancement.
