import { data, Form, Link, useActionData, useLoaderData } from "react-router";
import { cloudflareContext } from "../../lib/cloudflare-context";
import {
  adminRpc,
  adminSelect,
  friendlyAdminError,
  requireAdmin,
  requireAdminAction,
} from "../../lib/admin.server";
import type {
  AdminCourierApplication,
  AdminProductSubmission,
  AdminQualityCheck,
  AdminSellerApplication,
  AdminSellerProfile,
} from "../../lib/admin-types";
import {
  APPLICATION_STATUS_LABELS,
  ORIGIN_LABELS,
  QUALITY_RESULT_LABELS,
  SUBMISSION_STATUS_LABELS,
} from "../../lib/admin-types";
import {
  ActionFeedback,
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
    const [sellerApplications, courierApplications, submissions, qualityChecks, sellerProfiles] = await Promise.all([
      adminSelect<AdminSellerApplication>(auth, "seller_applications", {
        select: "id,reference,business_name,contact_name,phone,email,activity,product_types,origin_description,stock_capacity,notes,pilot_zone,status,applicant_user_id,created_at,updated_at",
        order: "created_at.desc",
        limit: "500",
      }),
      adminSelect<AdminCourierApplication>(auth, "courier_applications", {
        select: "id,reference,full_name,phone,email,transport,zones,availability,experience,pilot_zone,status,applicant_user_id,created_at,updated_at",
        order: "created_at.desc",
        limit: "500",
      }),
      adminSelect<AdminProductSubmission>(auth, "product_submissions", {
        select:
          "id,seller_profile_id,title,short_description,description,category_id,product_type,origin,price_mga,stock_quantity,status,submitted_at,created_at,product_id,product_submission_images(id,url,alt_text,sort_order,is_cover),quality_checks(result,findings,reviewed_at,created_at)",
        order: "created_at.desc",
        limit: "500",
      }),
      adminSelect<AdminQualityCheck>(auth, "quality_checks", {
        select: "id,product_submission_id,result,findings,reviewed_at,created_at",
        order: "created_at.desc",
        limit: "500",
      }),
      adminSelect<AdminSellerProfile>(auth, "seller_profiles", {
        select: "id,application_id,display_name,status,created_at,updated_at",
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
        sellerProfiles,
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
        sellerProfiles: [] as AdminSellerProfile[],
        q,
        error: "Les demandes en attente n'ont pas pu être chargées.",
      },
      { headers: auth.headers },
    );
  }
}

export async function action({ context, request }: Route.ActionArgs) {
  const { env } = context.get(cloudflareContext);
  const auth = await requireAdminAction(env, request);
  if (auth instanceof Response) return auth;

  const formData = await request.formData();
  const submissionId = String(formData.get("submissionId") ?? "").trim();
  const decision = String(formData.get("decision") ?? "").trim();
  const reason = String(formData.get("reason") ?? "").trim();
  if (
    !submissionId
    || !["approved", "needs_changes", "rejected"].includes(decision)
    || (decision !== "approved" && !reason)
  ) {
    return data(
      { error: "Décision incomplète ou motif manquant." },
      { headers: auth.headers },
    );
  }

  try {
    await adminRpc(auth, "admin_review_product_submission", {
      p_submission_id: submissionId,
      p_decision: decision,
      p_reason: reason || null,
    });
    return data(
      {
        ok: true,
        message:
          decision === "approved"
            ? "Le produit vendeur a été validé et publié."
            : decision === "rejected"
              ? "La soumission a été refusée."
              : "Des corrections ont été demandées au vendeur.",
      },
      { headers: auth.headers },
    );
  } catch (error) {
    console.error("Admin product submission review failed", error);
    return data({ error: friendlyAdminError(error) }, { headers: auth.headers });
  }
}

export default function AdminPendingPage() {
  const {
    sellerApplications,
    courierApplications,
    submissions,
    qualityChecks,
    sellerProfiles,
    q,
    error,
  } = useLoaderData<typeof loader>();
  const actionData = useActionData<typeof action>();
  const sellerNames = new Map(sellerProfiles.map((profile) => [profile.id, profile.display_name]));

  const total = sellerApplications.length + courierApplications.length + submissions.length + qualityChecks.length;

  return (
    <>
      <PageHeader
        title="Demandes en attente"
        description="Toutes les demandes qui attendent une action ou une décision. Les candidatures sont traitées dans leurs espaces dédiés ; les fiches produit vendeur peuvent être validées ou refusées ici."
      />

      {error ? <AdminError>{error}</AdminError> : null}
      <ActionFeedback data={actionData} />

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
                      <th>Vendeur</th>
                      <th>Origine</th>
                      <th>Prix</th>
                      <th>Stock</th>
                      <th>Statut</th>
                      <th>Créée le</th>
                      <th>Décision</th>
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
                        <td>
                          {submission.seller_profile_id
                            ? sellerNames.get(submission.seller_profile_id) ?? shortId(submission.seller_profile_id)
                            : "—"}
                        </td>
                        <td>{ORIGIN_LABELS[submission.origin] ?? submission.origin}</td>
                        <td>{formatMga(submission.price_mga)}</td>
                        <td>{submission.stock_quantity}</td>
                        <td><StatusBadge value={submission.status} labels={SUBMISSION_STATUS_LABELS} /></td>
                        <td>{formatDate(submission.submitted_at ?? submission.created_at)}</td>
                        <td>
                          <details className="admin-detail">
                            <summary>Voir la fiche</summary>
                            {submission.short_description ? <p>{submission.short_description}</p> : null}
                            {submission.description ? <p className="admin-cell-wrap">{submission.description}</p> : null}
                            {submission.product_submission_images?.length ? (
                              <div className="admin-submission-images">
                                {submission.product_submission_images.map((image) => (
                                  <a
                                    key={image.id}
                                    href={`/media-submission/${image.id}`}
                                    target="_blank"
                                    rel="noreferrer"
                                  >
                                    <img src={`/media-submission/${image.id}`} alt={image.alt_text ?? submission.title} loading="lazy" />
                                  </a>
                                ))}
                              </div>
                            ) : null}
                            {submission.status === "needs_changes" ? (
                              <p><strong>En attente de correction vendeur.</strong></p>
                            ) : null}
                          </details>
                          {submission.status === "submitted" || submission.status === "quality_review" ? (
                            <details className="admin-disclosure">
                              <summary>Décider</summary>
                              <Form className="admin-stack-form" method="post">
                                <input type="hidden" name="submissionId" value={submission.id} />
                                <label>
                                  Décision
                                  <select name="decision" defaultValue="approved">
                                    <option value="approved">Valider et publier</option>
                                    <option value="needs_changes">Demander des corrections</option>
                                    <option value="rejected">Refuser</option>
                                  </select>
                                </label>
                                <label>
                                  Motif
                                  <input
                                    name="reason"
                                    type="text"
                                    maxLength={500}
                                    placeholder="Obligatoire pour un refus ou une demande de correction"
                                  />
                                </label>
                                <button className="admin-button admin-button-primary" type="submit">
                                  Enregistrer la décision
                                </button>
                              </Form>
                            </details>
                          ) : null}
                        </td>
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
