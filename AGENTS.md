# Instructions for AI agents — OPTA

Before making changes, read:

1. `docs/DEVELOPMENT_GUARDRAILS.md` — authoritative development, merge, deployment and launch policy.
2. `docs/LAUNCH_STATUS.md` — current verified project state.
3. The relevant technical review and test documents under `docs/`.

## Operating principle

Build OPTA as a complete, tested platform before the first commercial product is published. Do not limit work to a static storefront. Accounts, authentication, catalogue, product detail, cart, checkout, order lifecycle, administration, seller operations and logistics are valid development scope.

## Agent autonomy

Agents are expected to inspect, implement, test, document, commit, open/update PRs and continue the roadmap without asking for approval at every ordinary development step.

Merging into `main` and manually deploying the OPTA Worker are permitted only when every condition in `docs/DEVELOPMENT_GUARDRAILS.md` is satisfied. Do not treat this as permission to apply production database migrations, mutate production data, configure secrets, incur costs, change global DNS, or publish the first commercial product.

## Protected resources

- Public URL: `https://opta.carabin.workers.dev` — preserve it.
- Do not modify Cloudflare Worker `optimus`.
- Do not modify Supabase project `optimus`.
- Do not change the global Cloudflare `carabin` subdomain.
- Do not expose secrets or invent commercial/product data.
- Stay within free service tiers unless the project owner explicitly authorizes a cost.

## Required execution discipline

Inspect before editing. Add regression tests. Run relevant checks. Inspect the diff. Update documentation. Verify CI and report only observed results. Never claim a test, merge or deployment succeeded unless its result was observed.

The first commercial product must not be published until the platform passes the launch-readiness criteria and receives the required final human approval.
