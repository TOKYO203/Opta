import { data, Form, Link, useActionData, useLoaderData } from "react-router";
import { cloudflareContext } from "../../lib/cloudflare-context";
import { adminRpc, adminSelect, friendlyAdminError, requireAdmin, requireAdminAction } from "../../lib/admin.server";
import type { AdminCourierApplication, AdminDeliveryMission } from "../../lib/admin-types";
import {
  APPLICATION_STATUS_LABELS,
  DELIVERY_STATUS_LABELS,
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
import type { Route } from "./+types/couriers";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Livreurs — Administration OPTA" },
    { name: "description", content: "Gestion des candidatures livreurs et des missions OPTA." },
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
    const [applications, missions] = await Promise.all([
      adminSelect<AdminCourierApplication>(auth, "courier_applications", {
        select: "id,reference,full_name,phone,email,transport,zones,availability,experience,pilot_zone,status,applicant_user_id,created_at,updated_at",
        order: "created_at.desc",
        limit: "500",
      }),
      adminSelect<AdminDeliveryMission>(auth, "delivery_missions", {
        select: "id,order_id,courier_application_id,status,cod_collected_mga,assigned_at,completed_at,created_at,updated_at",
        order: "created_at.desc",
        limit: "100",
      }),
    ]);

    const filteredApplications = applications.filter((application) => {
      const matchesStatus = !status || application.status === status;
      return matchesStatus && matchesText(
        [
          application.reference,
          application.full_name,
          application.phone,
          application.email,
          application.zones,
          application.availability,
        ],
        q,
      );
    });

    return data(
      {
        applications: filteredApplications,
        missions,
        q,
        status,
        error: null,
      },
      { headers: auth.headers },
    );
  } catch (error) {
    console.error("Admin couriers load failed", error);
    return data(
      {
        applications: [] as AdminCourierApplication[],
        missions: [] as AdminDeliveryMission[],
        q,
        status,
        error: "Les données livreurs n'ont pas pu être chargées.",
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
      p_kind: "courier",
      p_application_id: applicationId,
      p_status: status,
      p_reason: reason || null,
    });
    return data({ ok: true, message: "La candidature livreur a été mise à jour." }, { headers: auth.headers });
  } catch (error) {
    console.error("Admin courier application update failed", error);
    return data({ error: friendlyAdminError(error) }, { headers: auth.headers });
  }
}

export default function AdminCouriersPage() {
  const { applications, missions, q, status, error } = useLoaderData<typeof loader>();
  const actionData = useActionData<typeof action>();

  return (
    <>
      <PageHeader
        title="Livreurs"
        description="Examinez les candidatures livreurs et consultez les missions de livraison. Une candidature approuvée active l'espace livreur du compte lié ; les missions s'attribuent depuis le détail d'une commande."
      />

      <ActionFeedback data={actionData} />
      {error ? <AdminError>{error}</AdminError> : null}

      <Form className="admin-filters" method="get">
        <label>
          Rechercher
          <input name="q" type="search" defaultValue={q} placeholder="Référence, nom, téléphone, zone" />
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
          <Link className="admin-text-link" to="/admin/livreurs">Réinitialiser</Link>
        </div>
      </Form>

      <section className="admin-section" aria-labelledby="courier-applications-title">
        <div className="admin-section-heading">
          <div>
            <p className="admin-eyebrow">Candidatures</p>
            <h2 id="courier-applications-title">Pré-candidatures livreurs</h2>
          </div>
          <span className="admin-count">{applications.length} affichée{applications.length > 1 ? "s" : ""}</span>
        </div>

        {applications.length === 0 ? (
          <EmptyState
            title="Aucune candidature livreur"
            description="Aucune candidature ne correspond aux filtres actuels."
          />
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Livreur</th>
                  <th>Transport</th>
                  <th>Zones et disponibilité</th>
                  <th>Statut</th>
                  <th>Reçue le</th>
                  <th>Décision</th>
                </tr>
              </thead>
              <tbody>
                {applications.map((application) => (
                  <tr key={application.id}>
                    <td>
                      <strong>{application.full_name}</strong>
                      <small className="admin-cell-note">{application.phone}</small>
                      <small className="admin-cell-note">{application.email || "Email non renseigné"}</small>
                    </td>
                    <td>{application.transport}</td>
                    <td>
                      <details className="admin-detail">
                        <summary>Voir le dossier</summary>
                        <p><strong>Zones :</strong> {application.zones}</p>
                        <p><strong>Disponibilité :</strong> {application.availability}</p>
                        {application.experience ? <p><strong>Expérience :</strong> {application.experience}</p> : null}
                        <p>
                          <strong>Compte utilisateur :</strong>{" "}
                          {application.applicant_user_id
                            ? "candidature liée, activation automatique de l'espace livreur à l'approbation"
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

      <section className="admin-section" aria-labelledby="delivery-missions-title">
        <div className="admin-section-heading">
          <div>
            <p className="admin-eyebrow">Logistique</p>
            <h2 id="delivery-missions-title">Dernières missions</h2>
          </div>
          <span className="admin-count">100 dernières</span>
        </div>

        {missions.length === 0 ? (
          <EmptyState
            title="Aucune mission"
            description="Aucune mission de livraison n'est encore enregistrée."
          />
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Mission</th>
                  <th>Commande</th>
                  <th>Livreur</th>
                  <th>Statut</th>
                  <th>COD collecté</th>
                  <th>Créée le</th>
                </tr>
              </thead>
              <tbody>
                {missions.map((mission) => (
                  <tr key={mission.id}>
                    <td><code>{shortId(mission.id)}</code></td>
                    <td>
                      <Link className="admin-text-link" to={`/admin/commandes/${mission.order_id}`}>
                        <code>{shortId(mission.order_id)}</code>
                      </Link>
                    </td>
                    <td><code>{shortId(mission.courier_application_id)}</code></td>
                    <td><StatusBadge value={mission.status} labels={DELIVERY_STATUS_LABELS} /></td>
                    <td>{formatMga(mission.cod_collected_mga)}</td>
                    <td>{formatDate(mission.created_at)}</td>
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
