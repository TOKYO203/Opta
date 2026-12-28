import { data, Form, Link, useLoaderData } from "react-router";
import { cloudflareContext } from "../../lib/cloudflare-context";
import { adminSelect, requireAdmin } from "../../lib/admin.server";
import type {
  AdminCourierApplication,
  AdminProductSubmission,
  AdminQualityCheck,
  AdminSellerApplication,
} from "../../lib/admin-types";
import {
  APPLICATION_STATUS_LABELS,
  ORIGIN_LABELS,
  QUALITY_RESULT_LABELS,
  SUBMISSION_STATUS_LABELS,
} from "../../lib/admin-types";
import {
  AdminError,
  EmptyState,
  formatDate,
  formatMga,
  matchesText,
  PageHeader,
  StatusBadge,
  shortId,
} from "./shared";
import type { Route } from "./+types/pending";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Demandes en attente — Administration OPTA" },
    { name: "description", content: "Demandes et contrôles en attente de traitement." },
  ];
}

const PENDING_APPLICATION_STATUSES = new Set(["received", "under_review", "needs_information"]);
const PENDING_SUBMISSION_STATUSES = new Set(["submitted", "quality_review", "needs_changes"]);

export async function loader({ context, request }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  const auth = await requireAdmin(env, request);
  if (auth instanceof Response) return auth;

  const url = new URL(request.url);
  const q = (url.searchParams.get("q") ?? "").trim();

  try {
    const [sellerApplications, courierApplications, submissions, qualityChecks] = await Promise.all([
      adminSelect<AdminSellerApplication>(auth, "seller_applications", {
        select: "id,reference,business_name,contact_name,phone,email,activity,product_types,origin_description,stock_capacity,notes,pilot_zone,status,created_at,updated_at",
        order: "created_at.desc",
        limit: "500",
      }),
      adminSelect<AdminCourierApplication>(auth, "courier_applications", {
        select: "id,reference,full_name,phone,email,transport,zones,availability,experience,pilot_zone,status,created_at,updated_at",
        order: "created_at.desc",
        limit: "500",
      }),
      adminSelect<AdminProductSubmission>(auth, "product_submissions", {
        select: "id,seller_profile_id,title,origin,price_mga,stock_quantity,status,submitted_at,created_at",
        order: "created_at.desc",
        limit: "500",
      }),
      adminSelect<AdminQualityCheck>(auth, "quality_checks", {
        select: "id,product_submission_id,result,findings,reviewed_at,created_at",
        order: "created_at.desc",
        limit: "500",
      }),
    ]);

    const pendingSellers = sellerApplications.filter((application) =>
      PENDING_APPLICATION_STATUSES.has(application.status) &&
      matchesText(
        [application.reference, application.business_name, application.contact_name, application.phone, application.email],
        q,
      ),
    );
    const pendingCouriers = courierApplications.filter((application) =>
      PENDING_APPLICATION_STATUSES.has(application.status) &&
      matchesText(
        [application.reference, application.full_name, application.phone, application.email, application.zones],
        q,
      ),
    );
    const pendingSubmissions = submissions.filter((submission) =>
      PENDING_SUBMISSION_STATUSES.has(submission.status) &&
      matchesText(
        [submission.title, submission.origin, submission.id, submission.seller_profile_id],
        q,
      ),
    );
    const pendingChecks = qualityChecks.filter((check) =>
      check.result === "pending" &&
      matchesText([check.id, check.product_submission_id, check.findings], q),
    );

    return data(
      {
        sellerApplications: pendingSellers,
        courierApplications: pendingCouriers,
        submissions: pendingSubmissions,
        qualityChecks: pendingChecks,
        q,
        error: null,
      },
      { headers: auth.headers },
    );
  } catch (error) {
    console.error("Admin pending load failed", error);
    return data(
      {
        sellerApplications: [] as AdminSellerApplication[],
        courierApplications: [] as AdminCourierApplication[],
        submissions: [] as AdminProductSubmission[],
        qualityChecks: [] as AdminQualityCheck[],
        q,
        error: "Les demandes en attente n'ont pas pu être chargées.",
      },
      { headers: auth.headers },
    );
  }
}

export default function AdminPendingPage() {
  const {
    sellerApplications,
    courierApplications,
    submissions,
    qualityChecks,
    q,
    error,
  } = useLoaderData<typeof loader>();

  const total = sellerApplications.length + courierApplications.length + submissions.length + qualityChecks.length;

  return (
    <>
      <PageHeader
        title="Demandes en attente"
        description="Toutes les demandes qui attendent une action ou une décision. Les candidatures sont traitées dans leurs espaces dédiés ; les fiches produit et contrôles qualité restent en lecture pour le moment."
      />

      {error ? <AdminError>{error}</AdminError> : null}

      <Form className="admin-filters" method="get">
        <label>
          Rechercher
          <input name="q" type="search" defaultValue={q} placeholder="Nom, référence, titre ou identifiant" />
        </label>
        <div className="admin-filter-actions">
          <button className="admin-button admin-button-primary" type="submit">Filtrer</button>
          <Link className="admin-text-link" to="/admin/demandes">Réinitialiser</Link>
        </div>
      </Form>

      <div className="admin-stat-grid admin-stat-grid-compact">
        <article className="admin-stat-card">
          <p className="admin-stat-label">Candidatures vendeurs</p>
          <strong className="admin-stat-value">{sellerApplications.length}</strong>
        </article>
        <article className="admin-stat-card">
          <p className="admin-stat-label">Candidatures livreurs</p>
          <strong className="admin-stat-value">{courierApplications.length}</strong>
        </article>
        <article className="admin-stat-card">
          <p className="admin-stat-label">Fiches produit</p>
          <strong className="admin-stat-value">{submissions.length}</strong>
        </article>
        <article className="admin-stat-card">
          <p className="admin-stat-label">Contrôles qualité</p>
          <strong className="admin-stat-value">{qualityChecks.length}</strong>
        </article>
      </div>

      {total === 0 ? (
        <EmptyState
          title="Aucune demande en attente"
          description="Toutes les demandes visibles sont traitées ou aucun élément ne correspond au filtre."
        />
      ) : (
        <>
          <section className="admin-section" aria-labelledby="pending-sellers-title">
            <div className="admin-section-heading">
              <div>
                <p className="admin-eyebrow">Partenaires</p>
                <h2 id="pending-sellers-title">Candidatures vendeurs</h2>
              </div>
              <Link className="admin-text-link" to="/admin/vendeurs">Traiter dans Vendeurs</Link>
            </div>
            {sellerApplications.length === 0 ? (
              <EmptyState title="Aucune candidature vendeur en attente" />
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Référence</th>
                      <th>Activité</th>
                      <th>Contact</th>
                      <th>Statut</th>
                      <th>Reçue le</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sellerApplications.map((application) => (
                      <tr key={application.id}>
                        <td><code>{application.reference}</code></td>
                        <td>{application.business_name}<small className="admin-cell-note">{application.activity}</small></td>
                        <td>{application.contact_name}<small className="admin-cell-note">{application.phone}</small></td>
                        <td><StatusBadge value={application.status} labels={APPLICATION_STATUS_LABELS} /></td>
                        <td>{formatDate(application.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="admin-section" aria-labelledby="pending-couriers-title">
            <div className="admin-section-heading">
              <div>
                <p className="admin-eyebrow">Partenaires</p>
                <h2 id="pending-couriers-title">Candidatures livreurs</h2>
              </div>
              <Link className="admin-text-link" to="/admin/livreurs">Traiter dans Livreurs</Link>
            </div>
            {courierApplications.length === 0 ? (
              <EmptyState title="Aucune candidature livreur en attente" />
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Référence</th>
                      <th>Livreur</th>
                      <th>Transport</th>
                      <th>Statut</th>
                      <th>Reçue le</th>
                    </tr>
                  </thead>
                  <tbody>
                    {courierApplications.map((application) => (
                      <tr key={application.id}>
                        <td><code>{application.reference}</code></td>
                        <td>{application.full_name}<small className="admin-cell-note">{application.phone}</small></td>
                        <td>{application.transport}</td>
                        <td><StatusBadge value={application.status} labels={APPLICATION_STATUS_LABELS} /></td>
                        <td>{formatDate(application.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="admin-section" aria-labelledby="pending-submissions-title">
            <div className="admin-section-heading">
              <div>
                <p className="admin-eyebrow">Catalogue</p>
                <h2 id="pending-submissions-title">Fiches produit en attente</h2>
              </div>
              <Link className="admin-text-link" to="/admin/produits">Voir les produits</Link>
            </div>
            {submissions.length === 0 ? (
              <EmptyState title="Aucune fiche produit en attente" />
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Fiche</th>
                      <th>Origine</th>
                      <th>Prix</th>
                      <th>Stock</th>
                      <th>Statut</th>
                      <th>Créée le</th>
                    </tr>
                  </thead>
                  <tbody>
                    {submissions.map((submission) => (
                      <tr key={submission.id}>
                        <td>
                          <strong>{submission.title}</strong>
                          <small className="admin-cell-note">
                            <code>{shortId(submission.id)}</code>
                          </small>
                        </td>
                        <td>{ORIGIN_LABELS[submission.origin] ?? submission.origin}</td>
                        <td>{formatMga(submission.price_mga)}</td>
                        <td>{submission.stock_quantity}</td>
                        <td><StatusBadge value={submission.status} labels={SUBMISSION_STATUS_LABELS} /></td>
                        <td>{formatDate(submission.submitted_at ?? submission.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="admin-section" aria-labelledby="pending-quality-title">
            <div className="admin-section-heading">
              <div>
                <p className="admin-eyebrow">Qualité</p>
                <h2 id="pending-quality-title">Contrôles qualité en attente</h2>
              </div>
            </div>
            {qualityChecks.length === 0 ? (
              <EmptyState title="Aucun contrôle qualité en attente" />
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Contrôle</th>
                      <th>Fiche</th>
                      <th>Résultat</th>
                      <th>Constat</th>
                      <th>Créé le</th>
                    </tr>
                  </thead>
                  <tbody>
                    {qualityChecks.map((check) => (
                      <tr key={check.id}>
                        <td><code>{shortId(check.id)}</code></td>
                        <td><code>{shortId(check.product_submission_id)}</code></td>
                        <td><StatusBadge value={check.result} labels={QUALITY_RESULT_LABELS} /></td>
                        <td className="admin-cell-wrap">{check.findings || "—"}</td>
                        <td>{formatDate(check.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </>
  );
}
