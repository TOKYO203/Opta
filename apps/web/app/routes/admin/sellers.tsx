import { data, Form, Link, useActionData, useLoaderData } from "react-router";
import { cloudflareContext } from "../../lib/cloudflare-context";
import { adminRpc, adminSelect, friendlyAdminError, requireAdmin, requireAdminAction } from "../../lib/admin.server";
import type { AdminSellerApplication, AdminSellerProfile } from "../../lib/admin-types";
import {
  APPLICATION_STATUS_LABELS,
  SELLER_PROFILE_STATUS_LABELS,
} from "../../lib/admin-types";
import {
  ActionFeedback,
  AdminError,
  EmptyState,
  formatDate,
  matchesText,
  PageHeader,
  StatusBadge,
} from "./shared";
import type { Route } from "./+types/sellers";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Vendeurs — Administration OPTA" },
    { name: "description", content: "Gestion des candidatures et profils vendeurs OPTA." },
  ];
}

const decisionStatuses = ["under_review", "needs_information", "approved", "rejected"];
const terminalStatuses = new Set(["approved", "rejected", "withdrawn"]);

export async function loader({ context, request }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  const auth = await requireAdmin(env, request);
  if (auth instanceof Response) return auth;

  const url = new URL(request.url);
  const q = (url.searchParams.get("q") ?? "").trim();
  const status = (url.searchParams.get("statut") ?? "").trim();

  try {
    const [applications, profiles] = await Promise.all([
      adminSelect<AdminSellerApplication>(auth, "seller_applications", {
        select: "id,reference,business_name,contact_name,phone,email,activity,product_types,origin_description,stock_capacity,notes,pilot_zone,status,applicant_user_id,created_at,updated_at",
        order: "created_at.desc",
        limit: "500",
      }),
      adminSelect<AdminSellerProfile>(auth, "seller_profiles", {
        select: "id,application_id,display_name,status,created_at,updated_at",
        order: "created_at.desc",
        limit: "500",
      }),
    ]);

    const filteredApplications = applications.filter((application) => {
      const matchesStatus = !status || application.status === status;
      return matchesStatus && matchesText(
        [
          application.reference,
          application.business_name,
          application.contact_name,
          application.phone,
          application.email,
          application.activity,
          application.product_types,
        ],
        q,
      );
    });

    return data(
      { applications: filteredApplications, profiles, q, status, error: null },
      { headers: auth.headers },
    );
  } catch (error) {
    console.error("Admin sellers load failed", error);
    return data(
      {
        applications: [] as AdminSellerApplication[],
        profiles: [] as AdminSellerProfile[],
        q,
        status,
        error: "Les données vendeurs n'ont pas pu être chargées.",
      },
      { headers: auth.headers },
    );
  }
}

export async function action({ context, request }: Route.ActionArgs) {
  const { env } = context.get(cloudflareContext);
  const auth = await requireAdminAction(env, request);
  if (auth instanceof Response) return auth;

  const form = await request.formData();
  const applicationId = String(form.get("applicationId") ?? "").trim();
  const status = String(form.get("status") ?? "").trim();
  const reason = String(form.get("reason") ?? "").trim();
  if (!applicationId || !status) {
    return data({ error: "Candidature ou statut manquant." }, { headers: auth.headers });
  }

  try {
    await adminRpc(auth, "admin_update_partner_application", {
      p_kind: "seller",
      p_application_id: applicationId,
      p_status: status,
      p_reason: reason || null,
    });
    return data({ ok: true, message: "La candidature vendeur a été mise à jour." }, { headers: auth.headers });
  } catch (error) {
    console.error("Admin seller application update failed", error);
    return data({ error: friendlyAdminError(error) }, { headers: auth.headers });
  }
}

export default function AdminSellersPage() {
  const { applications, profiles, q, status, error } = useLoaderData<typeof loader>();
  const actionData = useActionData<typeof action>();

  return (
    <>
      <PageHeader
        title="Vendeurs"
        description="Examinez les candidatures, engagez une décision et consultez les profils vendeurs. Une approbation active le profil et rattache le compte lorsque la candidature est liée à un utilisateur."
      />

      <ActionFeedback data={actionData} />
      {error ? <AdminError>{error}</AdminError> : null}

      <Form className="admin-filters" method="get">
        <label>
          Rechercher
          <input name="q" type="search" defaultValue={q} placeholder="Référence, activité, contact, téléphone" />
        </label>
        <label>
          Statut
          <select name="statut" defaultValue={status}>
            <option value="">Tous les statuts</option>
            {Object.entries(APPLICATION_STATUS_LABELS).map(([value, label]) => (
              <option value={value} key={value}>{label}</option>
            ))}
          </select>
        </label>
        <div className="admin-filter-actions">
          <button className="admin-button admin-button-primary" type="submit">Filtrer</button>
          <Link className="admin-text-link" to="/admin/vendeurs">Réinitialiser</Link>
        </div>
      </Form>

      <section className="admin-section" aria-labelledby="seller-applications-title">
        <div className="admin-section-heading">
          <div>
            <p className="admin-eyebrow">Candidatures</p>
            <h2 id="seller-applications-title">Pré-candidatures vendeurs</h2>
          </div>
          <span className="admin-count">{applications.length} affichée{applications.length > 1 ? "s" : ""}</span>
        </div>

        {applications.length === 0 ? (
          <EmptyState
            title="Aucune candidature vendeur"
            description="Aucune candidature ne correspond aux filtres actuels."
          />
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Activité</th>
                  <th>Contact</th>
                  <th>Produits</th>
                  <th>Statut</th>
                  <th>Reçue le</th>
                  <th>Décision</th>
                </tr>
              </thead>
              <tbody>
                {applications.map((application) => (
                  <tr key={application.id}>
                    <td>
                      <strong>{application.business_name}</strong>
                      <small className="admin-cell-note">{application.activity}</small>
                    </td>
                    <td>
                      {application.contact_name}
                      <small className="admin-cell-note">{application.phone}</small>
                      <small className="admin-cell-note">
                        <a className="admin-text-link" href={`mailto:${application.email ?? ""}`}>
                          {application.email || "Email non renseigné"}
                        </a>
                      </small>
                    </td>
                    <td>
                      <details className="admin-detail">
                        <summary>Voir le dossier</summary>
                        <p><strong>Produits :</strong> {application.product_types}</p>
                        <p><strong>Origine :</strong> {application.origin_description}</p>
                        <p><strong>Capacité :</strong> {application.stock_capacity}</p>
                        {application.notes ? <p><strong>Notes :</strong> {application.notes}</p> : null}
                        <p>
                          <strong>Compte utilisateur :</strong>{" "}
                          {application.applicant_user_id
                            ? "candidature liée, activation automatique du rôle vendeur à l'approbation"
                            : "candidature anonyme, aucun compte à activer automatiquement"}
                        </p>
                      </details>
                    </td>
                    <td><StatusBadge value={application.status} labels={APPLICATION_STATUS_LABELS} /></td>
                    <td>{formatDate(application.created_at)}</td>
                    <td>
                      {terminalStatuses.has(application.status) ? (
                        <span className="admin-form-note">Statut terminal</span>
                      ) : (
                        <details className="admin-disclosure">
                          <summary>Traiter</summary>
                          <Form className="admin-stack-form" method="post">
                            <input type="hidden" name="applicationId" value={application.id} />
                            <label>
                              Nouveau statut
                              <select name="status" defaultValue="under_review">
                                {decisionStatuses.map((value) => (
                                  <option value={value} key={value}>
                                    {APPLICATION_STATUS_LABELS[value] ?? value}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <label>
                              Motif
                              <input
                                name="reason"
                                type="text"
                                maxLength={500}
                                placeholder="Obligatoire pour un refus ou une demande d'information"
                              />
                            </label>
                            <button className="admin-button admin-button-primary" type="submit">
                              Mettre à jour
                            </button>
                          </Form>
                        </details>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="admin-section" aria-labelledby="seller-profiles-title">
        <div className="admin-section-heading">
          <div>
            <p className="admin-eyebrow">Partenaires</p>
            <h2 id="seller-profiles-title">Profils vendeurs</h2>
          </div>
          <Link className="admin-text-link" to="/admin/utilisateurs">Relier aux comptes</Link>
        </div>

        {profiles.length === 0 ? (
          <EmptyState
            title="Aucun profil vendeur"
            description="Un profil est créé lorsqu'une candidature vendeur est approuvée."
          />
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Nom affiché</th>
                  <th>Candidature</th>
                  <th>Statut</th>
                  <th>Créé le</th>
                </tr>
              </thead>
              <tbody>
                {profiles.map((profile) => (
                  <tr key={profile.id}>
                    <td><strong>{profile.display_name}</strong></td>
                    <td><code>{profile.application_id ?? "—"}</code></td>
                    <td><StatusBadge value={profile.status} labels={SELLER_PROFILE_STATUS_LABELS} /></td>
                    <td>{formatDate(profile.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
