import { data, Form, Link, useActionData, useLoaderData } from "react-router";
import { cloudflareContext } from "../lib/cloudflare-context";
import {
  friendlySellerError,
  requireSeller,
  requireSellerAction,
  sellerRpc,
  sellerSelect,
} from "../lib/seller.server";
import {
  APPLICATION_STATUS_LABELS,
  ORDER_STATUS_LABELS,
  SUBMISSION_STATUS_LABELS,
} from "../lib/admin-types";
import { SiteHeader } from "../components/site-header";
import { SiteFooter } from "../components/site-footer";
import type { Route } from "./+types/seller-dashboard";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Tableau de bord vendeur — OPTA Madagascar" },
    { name: "description", content: "Gérez vos produits et commandes OPTA." },
  ];
}

type SellerProfileRow = {
  id: string;
  display_name: string;
  contact_name: string | null;
  phone: string | null;
  email: string | null;
  activity: string | null;
  product_types: string | null;
  origin_description: string | null;
  stock_capacity: string | null;
  notes: string | null;
  status: string;
};

type SellerApplicationRow = {
  id: string;
  reference: string;
  business_name: string;
  status: string;
  created_at: string;
  updated_at: string;
};

type SubmissionImage = {
  id: string;
  url: string;
  alt_text: string | null;
  sort_order: number;
  is_cover: boolean;
};

type SubmissionQualityCheck = {
  result: string;
  findings: string | null;
  reviewed_at: string | null;
  created_at: string;
};

type SellerSubmissionRow = {
  id: string;
  title: string;
  short_description: string | null;
  description: string | null;
  category_id: string | null;
  product_type: string;
  origin: string;
  price_mga: number | null;
  stock_quantity: number;
  status: string;
  submitted_at: string | null;
  created_at: string;
  updated_at: string;
  product_id: string | null;
  product_submission_images: SubmissionImage[] | null;
  quality_checks: SubmissionQualityCheck[] | null;
};

type SellerOrderRow = {
  order_id: string;
  order_reference: string;
  order_status: string;
  ordered_at: string;
  item_title: string;
  quantity: number;
  unit_price_mga: number;
  line_total_mga: number;
};

export async function loader({ context, request }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  const auth = await requireSeller(env, request);
  if (auth instanceof Response) return auth;

  try {
    const [profiles, applications, submissions, orders] = await Promise.all([
      sellerSelect<SellerProfileRow>(auth, "seller_profiles", {
        select: "id,display_name,contact_name,phone,email,activity,product_types,origin_description,stock_capacity,notes,status",
        id: `eq.${auth.sellerProfileId}`,
        limit: "1",
      }),
      sellerSelect<SellerApplicationRow>(auth, "seller_applications", {
        select: "id,reference,business_name,status,created_at,updated_at",
        applicant_user_id: `eq.${auth.user.id}`,
        order: "created_at.desc",
        limit: "1",
      }),
      sellerSelect<SellerSubmissionRow>(auth, "product_submissions", {
        select:
          "id,title,short_description,description,category_id,product_type,origin,price_mga,stock_quantity,status,submitted_at,created_at,updated_at,product_id,product_submission_images(id,url,alt_text,sort_order,is_cover),quality_checks(result,findings,reviewed_at,created_at)",
        order: "created_at.desc",
        limit: "100",
      }),
      sellerRpc<SellerOrderRow[]>(auth, "seller_list_orders", {}),
    ]);

    const productIds = submissions
      .map((submission) => submission.product_id)
      .filter((id): id is string => Boolean(id));
    const products = productIds.length > 0
      ? await sellerSelect<{ id: string; slug: string; status: string; stock_quantity: number }>(auth, "products", {
          select: "id,slug,status,stock_quantity",
          id: `in.(${productIds.join(",")})`,
          limit: "100",
        })
      : [];

    return data(
      {
        sellerProfile: profiles[0] ?? null,
        application: applications[0] ?? null,
        submissions: submissions.map((submission) => ({
          ...submission,
          images: [...(submission.product_submission_images ?? [])].sort(
            (left, right) =>
              Number(right.is_cover) - Number(left.is_cover)
              || left.sort_order - right.sort_order,
          ),
          checks: [...(submission.quality_checks ?? [])].sort((left, right) =>
            (right.reviewed_at ?? right.created_at).localeCompare(left.reviewed_at ?? left.created_at),
          ),
        })),
        productSlugs: Object.fromEntries(
          products.map((product) => [product.id, product.slug]),
        ) as Record<string, string>,
        productStocks: Object.fromEntries(
          products.map((product) => [product.id, Number(product.stock_quantity)]),
        ) as Record<string, number>,
        orders,
        error: null as string | null,
      },
      { headers: auth.headers },
    );
  } catch (error) {
    console.error("Seller dashboard load failed", error);
    return data(
      {
        sellerProfile: null,
        application: null,
        submissions: [],
        productSlugs: {} as Record<string, string>,
        productStocks: {} as Record<string, number>,
        orders: [],
        error: "Les données de votre espace vendeur n'ont pas pu être chargées.",
      },
      { headers: auth.headers },
    );
  }
}

export async function action({ context, request }: Route.ActionArgs) {
  const { env } = context.get(cloudflareContext);
  const auth = await requireSellerAction(env, request);
  if (auth instanceof Response) return auth;

  const formData = await request.formData();
  const textField = (name: string): string => {
    const value = formData.get(name);
    return typeof value === "string" ? value : "";
  };

  try {
    await sellerRpc<null>(auth, "seller_update_profile", {
      p_display_name: textField("displayName"),
      p_contact_name: textField("contactName"),
      p_phone: textField("phone"),
      p_email: textField("email"),
      p_activity: textField("activity"),
      p_product_types: textField("productTypes"),
      p_origin_description: textField("originDescription"),
      p_stock_capacity: textField("stockCapacity"),
      p_notes: textField("notes"),
    });
    return data(
      { ok: true as const, message: "Votre profil vendeur a été enregistré." },
      { headers: auth.headers },
    );
  } catch (error) {
    console.error("Seller profile update failed", error);
    return data(
      { ok: false as const, error: friendlySellerError(error) },
      { headers: auth.headers },
    );
  }
}

function formatPrice(price: number | null): string {
  if (price === null) return "Prix à confirmer";
  try {
    return `${new Intl.NumberFormat("fr-FR").format(price)} MGA`;
  } catch {
    return `${price} MGA`;
  }
}

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  try {
    return new Intl.DateTimeFormat("fr-FR", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(date);
  } catch {
    return value;
  }
}

function groupOrders(rows: SellerOrderRow[]): Array<{
  id: string;
  reference: string;
  status: string;
  orderedAt: string;
  lines: SellerOrderRow[];
  total: number;
}> {
  const groups = new Map<string, {
    id: string;
    reference: string;
    status: string;
    orderedAt: string;
    lines: SellerOrderRow[];
    total: number;
  }>();
  for (const row of rows) {
    const existing = groups.get(row.order_id);
    if (existing) {
      existing.lines.push(row);
      existing.total += Number(row.line_total_mga);
    } else {
      groups.set(row.order_id, {
        id: row.order_id,
        reference: row.order_reference,
        status: row.order_status,
        orderedAt: row.ordered_at,
        lines: [row],
        total: Number(row.line_total_mga),
      });
    }
  }
  return [...groups.values()];
}

export default function SellerDashboardPage() {
  const { sellerProfile, application, submissions, productSlugs, productStocks, orders, error } =
    useLoaderData<typeof loader>();
  const actionData = useActionData<typeof action>();
  const orderGroups = groupOrders(orders);

  return (
    <>
      <SiteHeader />
      <main className="container" id="main-content" tabIndex={-1}>
        <section className="seller-dashboard" aria-label="Tableau de bord vendeur">
          <header className="seller-dashboard-header">
            <p className="eyebrow"><span className="status-dot" /> Espace vendeur</p>
            <h1>Tableau de bord vendeur</h1>
            <p className="lead">
              Complétez votre profil, préparez vos produits et suivez leur validation.
            </p>
          </header>

          {error ? <p className="application-error" role="alert">{error}</p> : null}

          {sellerProfile ? (
            <section className="seller-dashboard-section" aria-labelledby="seller-profile-title">
              <div className="seller-section-head">
                <div>
                  <p className="section-kicker">Profil</p>
                  <h2 id="seller-profile-title">Mon profil vendeur</h2>
                </div>
                {application ? (
                  <span className="order-status-badge">
                    Candidature {APPLICATION_STATUS_LABELS[application.status] ?? application.status}
                  </span>
                ) : null}
              </div>

              {application ? (
                <p className="seller-application-summary">
                  Dossier <strong>{application.reference}</strong> — {application.business_name}.
                </p>
              ) : null}

              {actionData?.ok ? (
                <p className="application-note" role="status">{actionData.message}</p>
              ) : null}
              {actionData && !actionData.ok ? (
                <p className="application-error" role="alert">{actionData.error}</p>
              ) : null}

              <Form className="application-form seller-profile-form" method="post">
                <div className="form-grid">
                  <label>
                    Nom affiché *
                    <input name="displayName" type="text" required minLength={2} maxLength={120} defaultValue={sellerProfile.display_name} />
                  </label>
                  <label>
                    Nom du responsable *
                    <input name="contactName" type="text" required minLength={2} maxLength={120} autoComplete="name" defaultValue={sellerProfile.contact_name ?? ""} />
                  </label>
                  <label>
                    Téléphone / WhatsApp *
                    <input name="phone" type="tel" required minLength={6} maxLength={40} autoComplete="tel" defaultValue={sellerProfile.phone ?? ""} />
                  </label>
                  <label>
                    E-mail
                    <input name="email" type="email" maxLength={160} autoComplete="email" defaultValue={sellerProfile.email ?? ""} />
                  </label>
                  <label>
                    Type d'activité *
                    <select name="activity" required defaultValue={sellerProfile.activity ?? ""}>
                      <option value="" disabled>Choisir</option>
                      <option value="commerce">Commerce / magasin</option>
                      <option value="artisan">Artisan</option>
                      <option value="grossiste">Grossiste / fournisseur</option>
                      <option value="producteur">Producteur</option>
                    </select>
                  </label>
                  <label>
                    Types de produits *
                    <input name="productTypes" type="text" required minLength={3} maxLength={240} defaultValue={sellerProfile.product_types ?? ""} />
                  </label>
                </div>
                <label>
                  Origine des produits *
                  <textarea name="originDescription" required minLength={3} maxLength={1000} rows={4} defaultValue={sellerProfile.origin_description ?? ""} />
                </label>
                <label>
                  Capacité de stock *
                  <textarea name="stockCapacity" required minLength={2} maxLength={500} rows={3} defaultValue={sellerProfile.stock_capacity ?? ""} />
                </label>
                <label>
                  Informations complémentaires
                  <textarea name="notes" maxLength={1500} rows={3} defaultValue={sellerProfile.notes ?? ""} />
                </label>
                <button className="button button-primary" type="submit">
                  Enregistrer le profil
                </button>
              </Form>
            </section>
          ) : null}

          <section className="seller-dashboard-section" aria-labelledby="seller-publications-title">
            <div className="seller-section-head">
              <div>
                <p className="section-kicker">Catalogue</p>
                <h2 id="seller-publications-title">Mes publications</h2>
              </div>
              <Link className="button button-primary" to="/vendeur/soumettre-produit">
                Soumettre un produit
              </Link>
            </div>

            {submissions.length === 0 ? (
              <p className="application-note">
                Aucun produit pour le moment. Préparez un brouillon, puis soumettez-le
                à la validation administrative.
              </p>
            ) : (
              <div className="seller-publication-list">
                {submissions.map((submission) => {
                  const cover = submission.images[0] ?? null;
                  const latestCheck = submission.checks[0] ?? null;
                  const editable = submission.status === "draft" || submission.status === "needs_changes";
                  const productSlug = submission.product_id
                    ? productSlugs[submission.product_id] ?? null
                    : null;
                  const displayStock = submission.product_id
                    && productStocks[submission.product_id] !== undefined
                    ? productStocks[submission.product_id]
                    : submission.stock_quantity;
                  return (
                    <article className="seller-publication-card" key={submission.id}>
                      <div className="seller-publication-media">
                        {cover ? (
                          <img
                            src={`/media-submission/${cover.id}`}
                            alt={cover.alt_text ?? submission.title}
                            loading="lazy"
                          />
                        ) : (
                          <span className="product-card-placeholder">OPTA</span>
                        )}
                      </div>
                      <div className="seller-publication-body">
                        <div className="seller-publication-head">
                          <h3>{submission.title}</h3>
                          <span className="order-status-badge">
                            {SUBMISSION_STATUS_LABELS[submission.status] ?? submission.status}
                          </span>
                        </div>
                        <p className="seller-publication-meta">
                          {formatPrice(submission.price_mga)} · stock {displayStock}
                        </p>
                        {latestCheck && (submission.status === "needs_changes" || submission.status === "rejected") ? (
                          <p className="seller-publication-reason">
                            <strong>Motif :</strong> {latestCheck.findings ?? "Aucun motif détaillé."}
                          </p>
                        ) : null}
                        <div className="seller-publication-actions">
                          {editable ? (
                            <Link className="text-link" to={`/vendeur/soumettre-produit?id=${submission.id}`}>
                              Modifier le brouillon <span aria-hidden="true">→</span>
                            </Link>
                          ) : null}
                          {productSlug ? (
                            <Link className="text-link" to={`/catalogue/${productSlug}`}>
                              Voir la fiche publique <span aria-hidden="true">→</span>
                            </Link>
                          ) : null}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          <section className="seller-dashboard-section" aria-labelledby="seller-orders-title">
            <div className="seller-section-head">
              <div>
                <p className="section-kicker">Commandes</p>
                <h2 id="seller-orders-title">Mes commandes</h2>
              </div>
            </div>
            <p className="application-note">
              Seules les lignes contenant vos produits sont affichées. Les
              coordonnées de l'acheteur ne sont pas exposées au vendeur.
            </p>

            {orderGroups.length === 0 ? (
              <p className="application-note">Aucune commande ne contient encore vos produits.</p>
            ) : (
              <div className="seller-order-list">
                {orderGroups.map((group) => (
                  <article className="seller-order-card" key={group.id}>
                    <header className="seller-order-head">
                      <div>
                        <strong>{group.reference}</strong>
                        <p>{formatDate(group.orderedAt)}</p>
                      </div>
                      <span className="order-status-badge">
                        {ORDER_STATUS_LABELS[group.status] ?? group.status}
                      </span>
                    </header>
                    <ul className="seller-order-lines">
                      {group.lines.map((line, index) => (
                        <li key={`${line.order_id}-${index}`}>
                          <span>
                            <strong>{line.item_title}</strong>
                            <small>{line.quantity} × {formatPrice(Number(line.unit_price_mga))}</small>
                          </span>
                          <span>{formatPrice(Number(line.line_total_mga))}</span>
                        </li>
                      ))}
                    </ul>
                    <p className="seller-order-total">
                      Total de vos lignes : <strong>{formatPrice(group.total)}</strong>
                    </p>
                  </article>
                ))}
              </div>
            )}
          </section>

          <div className="seller-dashboard-actions">
            <Link className="button button-light" to="/compte">Retour au compte</Link>
            <Link className="button button-light" to="/catalogue">Voir le catalogue</Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
