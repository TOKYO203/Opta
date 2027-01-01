import { data, Form, useActionData, useLoaderData } from "react-router";
import { cloudflareContext } from "../lib/cloudflare-context";
import {
  courierRpc,
  friendlyCourierError,
  requireCourier,
  requireCourierAction,
  type CourierMission,
} from "../lib/courier.server";
import {
  DELIVERY_STATUS_LABELS,
  ORDER_STATUS_LABELS,
} from "../lib/admin-types";
import { COURIER_MISSION_TRANSITIONS } from "../lib/order-workflow";
import { SiteHeader } from "../components/site-header";
import { SiteFooter } from "../components/site-footer";
import { CourierLivePosition } from "../components/courier-live-position";
import type { Route } from "./+types/courier-dashboard";
import "../delivery.css";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Espace livreur — OPTA Madagascar" },
    {
      name: "description",
      content: "Missions attribuées, profil et historique du livreur OPTA.",
    },
  ];
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const MISSION_ACTION_LABELS: Record<string, string> = {
  accepted: "Accepter la mission",
  picked_up: "Confirmer la récupération",
  in_transit: "Démarrer la livraison",
  delivered: "Confirmer la livraison",
  failed: "Signaler un incident",
};

function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function formatMga(value: number | string | null | undefined): string {
  if (value === null || value === undefined) return "—";
  return `${new Intl.NumberFormat("fr-FR").format(Number(value))} MGA`;
}

export async function loader({ context, request }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  const auth = await requireCourier(env, request);
  if (auth instanceof Response) return auth;

  let missions: CourierMission[] = [];
  let error: string | null = null;
  try {
    const result = await courierRpc<CourierMission[]>(auth, "courier_list_missions", {});
    missions = Array.isArray(result) ? result : [];
  } catch (loadError) {
    console.error("Courier missions load failed", loadError);
    error = "Vos missions n'ont pas pu être chargées.";
  }

  return data(
    { application: auth.application, missions, error },
    { headers: auth.headers },
  );
}

export async function action({ context, request }: Route.ActionArgs) {
  const { env } = context.get(cloudflareContext);
  const auth = await requireCourierAction(env, request);
  if (auth instanceof Response) return auth;

  const form = await request.formData();
  const intent = String(form.get("intent") ?? "");

  try {
    if (intent === "profile") {
      await courierRpc(auth, "courier_update_profile", {
        p_full_name: String(form.get("fullName") ?? "").trim(),
        p_phone: String(form.get("phone") ?? "").trim(),
        p_email: String(form.get("email") ?? "").trim(),
        p_transport: String(form.get("transport") ?? "").trim(),
        p_zones: String(form.get("zones") ?? "").trim(),
        p_availability: String(form.get("availability") ?? "").trim(),
        p_experience: String(form.get("experience") ?? "").trim(),
      });
      return data(
        { ok: true as const, message: "Profil livreur mis à jour." },
        { headers: auth.headers },
      );
    }

    if (intent === "position") {
        const missionId = String(form.get("missionId") ?? "").trim();
        const latitude = Number(form.get("latitude"));
        const longitude = Number(form.get("longitude"));
        const accuracy = Number(form.get("accuracy"));
        const headingValue = String(form.get("heading") ?? "").trim();
        const speedValue = String(form.get("speed") ?? "").trim();
        const recordedAt = String(form.get("recordedAt") ?? "").trim();
        const heading = headingValue ? Number(headingValue) : null;
        const speed = speedValue ? Number(speedValue) : null;

        if (
          !UUID_PATTERN.test(missionId) ||
          !Number.isFinite(latitude) || latitude < -90 || latitude > 90 ||
          !Number.isFinite(longitude) || longitude < -180 || longitude > 180 ||
          !Number.isFinite(accuracy) || accuracy < 0 || accuracy > 100000 ||
          (heading !== null && (!Number.isFinite(heading) || heading < 0 || heading >= 360)) ||
          (speed !== null && (!Number.isFinite(speed) || speed < 0)) ||
          !recordedAt || Number.isNaN(Date.parse(recordedAt))
        ) {
          return data(
            { ok: false as const, error: "Position GPS invalide." },
            { headers: auth.headers },
          );
        }

        await courierRpc(auth, "courier_update_mission_position", {
          p_mission_id: missionId,
          p_latitude: latitude,
          p_longitude: longitude,
          p_accuracy_m: accuracy,
          p_heading_deg: heading,
          p_speed_mps: speed,
          p_recorded_at: new Date(recordedAt).toISOString(),
        });
        return data(
          { ok: true as const, message: "Position GPS enregistrée." },
          { headers: auth.headers },
        );
    }

    if (intent === "mission") {
      const missionId = String(form.get("missionId") ?? "").trim();
      const status = String(form.get("status") ?? "").trim();
      if (!UUID_PATTERN.test(missionId) || !status) {
        return data(
          { ok: false as const, error: "Mission ou statut manquant." },
          { headers: auth.headers },
        );
      }
      await courierRpc(auth, "courier_update_mission_status", {
        p_mission_id: missionId,
        p_status: status,
      });
      return data(
        { ok: true as const, message: "Le statut de la mission a été mis à jour." },
        { headers: auth.headers },
      );
    }

    return data(
      { ok: false as const, error: "Action inconnue." },
      { headers: auth.headers },
    );
  } catch (actionError) {
    console.error("Courier dashboard action failed", actionError);
    return data(
      { ok: false as const, error: friendlyCourierError(actionError) },
      { headers: auth.headers },
    );
  }
}

function MissionDetails({ mission }: { mission: CourierMission }) {
  const items = Array.isArray(mission.items) ? mission.items : [];
  return (
    <>
      <dl className="courier-mission-meta">
        <div><dt>Client</dt><dd>{mission.customer_name}</dd></div>
        <div><dt>Téléphone</dt><dd><a href={`tel:${mission.customer_phone}`}>{mission.customer_phone}</a></dd></div>
        <div><dt>Adresse de livraison</dt><dd>{mission.delivery_address}</dd></div>
        <div><dt>Zone</dt><dd>{mission.pilot_zone}</dd></div>
        <div><dt>Montant de la commande</dt><dd>{formatMga(mission.total_mga)}</dd></div>
        <div><dt>Mode de paiement</dt><dd>{mission.payment_method === "cash_on_delivery" ? "Paiement à la livraison" : mission.payment_method}</dd></div>
      </dl>
      <ul className="courier-mission-items">
        {items.map((item, index) => (
          <li key={`${mission.mission_id}-${index}`}>
            <span>{item.quantity} × {item.title}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

export default function CourierDashboard() {
  const { application, missions, error } = useLoaderData<typeof loader>();
  const actionData = useActionData<typeof action>();
  const activeMissions = missions.filter((mission) =>
    ["assigned", "accepted", "picked_up", "in_transit"].includes(mission.mission_status),
  );
  const pastMissions = missions.filter((mission) =>
    ["delivered", "failed", "cancelled"].includes(mission.mission_status),
  );
  const deliveredCount = pastMissions.filter((mission) => mission.mission_status === "delivered").length;

  return (
    <>
      <SiteHeader />
      <main className="container courier-dashboard" id="main-content" tabIndex={-1}>
        <header className="courier-dashboard-header">
          <p className="eyebrow"><span className="status-dot" /> OPTA DELIVERY · ESPACE LIVREUR</p>
          <h1>Bonjour {application.full_name.split(" ")[0]}.</h1>
          <p className="lead">
            Votre espace de travail pour organiser vos missions, contacter les clients
            et confirmer chaque étape de livraison.
          </p>
        </header>

        <section className="courier-overview" aria-label="Résumé de votre activité">
          <article className="courier-overview-card">
            <span className="courier-overview-icon" aria-hidden="true">↗</span>
            <div><strong>{activeMissions.length}</strong><span>Mission{activeMissions.length > 1 ? "s" : ""} active{activeMissions.length > 1 ? "s" : ""}</span></div>
          </article>
          <article className="courier-overview-card">
            <span className="courier-overview-icon" aria-hidden="true">✓</span>
            <div><strong>{deliveredCount}</strong><span>Livraison{deliveredCount > 1 ? "s" : ""} terminée{deliveredCount > 1 ? "s" : ""}</span></div>
          </article>
          <article className="courier-overview-card">
            <span className="courier-overview-icon" aria-hidden="true">▤</span>
            <div><strong>{missions.length}</strong><span>Mission{missions.length > 1 ? "s" : ""} au total</span></div>
          </article>
        </section>

        {actionData && !actionData.ok ? (
          <p className="application-error" role="alert">{actionData.error}</p>
        ) : null}
        {actionData?.ok ? (
          <p className="form-success" role="status">{actionData.message}</p>
        ) : null}
        {error ? <p className="application-error" role="alert">{error}</p> : null}

        <section className="courier-dashboard-section" aria-labelledby="courier-active-title">
          <div className="seller-section-head">
            <div>
              <p className="eyebrow">Votre activité</p>
              <h2 id="courier-active-title">Missions à effectuer</h2>
            </div>
            <span className="order-status-badge">{activeMissions.length} active{activeMissions.length > 1 ? "s" : ""}</span>
          </div>
          {activeMissions.length === 0 ? (
            <div className="seller-form-state">
              <strong>Aucune mission pour le moment</strong><br />
              Les nouvelles livraisons attribuées apparaîtront ici. Vous pourrez les accepter
              et suivre les étapes depuis cet espace.
            </div>
          ) : (
            <div className="courier-mission-list">
              {activeMissions.map((mission) => (
                <article className="courier-mission-card" key={mission.mission_id}>
                  <header className="courier-mission-head">
                    <div>
                      <p className="eyebrow">Référence de commande</p>
                      <h3>{mission.order_reference}</h3>
                      <p className="seller-publication-meta">
                        Attribuée le {formatDate(mission.assigned_at ?? mission.mission_created_at)}
                      </p>
                    </div>
                    <div className="courier-mission-statuses">
                      <span className="order-status-badge">
                        {DELIVERY_STATUS_LABELS[mission.mission_status] ?? mission.mission_status}
                      </span>
                      <span className="order-status-badge">
                        {ORDER_STATUS_LABELS[mission.order_status] ?? mission.order_status}
                      </span>
                    </div>
                  </header>
                  <div className="courier-mission-body">
                    <MissionDetails mission={mission} />
                    {mission.mission_status === "in_transit" ? (
                      <CourierLivePosition
                        missionId={mission.mission_id}
                        active
                      />
                    ) : null}
                    <div className="courier-mission-actions">
                      {(COURIER_MISSION_TRANSITIONS[mission.mission_status] ?? []).map((status) => (
                        <Form method="post" key={status}>
                          <input type="hidden" name="intent" value="mission" />
                          <input type="hidden" name="missionId" value={mission.mission_id} />
                          <input type="hidden" name="status" value={status} />
                          <button
                            className={status === "failed" ? "button button-light" : "button button-primary"}
                            type="submit"
                          >
                            {MISSION_ACTION_LABELS[status] ?? DELIVERY_STATUS_LABELS[status] ?? status}
                          </button>
                        </Form>
                      ))}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="courier-dashboard-section" aria-labelledby="courier-profile-title">
          <div className="seller-section-head">
            <div>
              <p className="eyebrow">Compte professionnel</p>
              <h2 id="courier-profile-title">Mon profil livreur</h2>
            </div>
            <span className="order-status-badge">Réf. {application.reference}</span>
          </div>
          <p className="application-note">
            Candidature {application.status === "approved" ? "approuvée" : application.status}.
            Vos informations servent à organiser les livraisons et à vous contacter en cas de besoin.
          </p>
          <Form className="application-form courier-profile-form" method="post">
            <input type="hidden" name="intent" value="profile" />
            <div className="form-grid">
              <label>
                Nom complet *
                <input name="fullName" type="text" required maxLength={120} defaultValue={application.full_name} autoComplete="name" />
              </label>
              <label>
                Téléphone *
                <input name="phone" type="tel" required maxLength={40} defaultValue={application.phone} autoComplete="tel" />
              </label>
              <label>
                E-mail
                <input name="email" type="email" maxLength={160} defaultValue={application.email ?? ""} autoComplete="email" />
              </label>
              <label>
                Moyen de transport *
                <select name="transport" required defaultValue={application.transport}>
                  <option value="motorcycle">Moto</option>
                  <option value="bicycle">Vélo</option>
                  <option value="car">Voiture</option>
                  <option value="van">Camionnette</option>
                  <option value="walking">À pied</option>
                </select>
              </label>
            </div>
            <label>
              Zones desservies *
              <textarea name="zones" required maxLength={500} rows={3} defaultValue={application.zones} />
            </label>
            <label>
              Disponibilités *
              <textarea name="availability" required maxLength={500} rows={3} defaultValue={application.availability} />
            </label>
            <label>
              Expérience
              <textarea name="experience" maxLength={1000} rows={3} defaultValue={application.experience ?? ""} />
            </label>
            <button className="button button-primary" type="submit">Enregistrer les modifications</button>
          </Form>
        </section>

        <section className="courier-dashboard-section" aria-labelledby="courier-history-title">
          <div className="seller-section-head">
            <div>
              <p className="eyebrow">Historique</p>
              <h2 id="courier-history-title">Livraisons précédentes</h2>
            </div>
            <span className="order-status-badge">{pastMissions.length} mission{pastMissions.length > 1 ? "s" : ""}</span>
          </div>
          {pastMissions.length === 0 ? (
            <p className="seller-form-state">Vos missions terminées et incidents apparaîtront ici.</p>
          ) : (
            <div className="courier-mission-list courier-history-list">
              {pastMissions.map((mission) => (
                <article className="courier-mission-card" key={mission.mission_id}>
                  <header className="courier-mission-head">
                    <div>
                      <p className="eyebrow">Commande</p>
                      <h3>{mission.order_reference}</h3>
                      <p className="seller-publication-meta">Terminée le {formatDate(mission.completed_at)}</p>
                    </div>
                    <div className="courier-mission-statuses">
                      <span className="order-status-badge">
                        {DELIVERY_STATUS_LABELS[mission.mission_status] ?? mission.mission_status}
                      </span>
                      <span className="order-status-badge">
                        {ORDER_STATUS_LABELS[mission.order_status] ?? mission.order_status}
                      </span>
                    </div>
                  </header>
                  <details className="courier-history-details">
                    <summary>Afficher les détails de cette mission</summary>
                    <div className="courier-mission-body"><MissionDetails mission={mission} /></div>
                  </details>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
