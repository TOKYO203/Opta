import { data, Form, Link, useLoaderData } from "react-router";
import { cloudflareContext } from "../../lib/cloudflare-context";
import { adminSelect, requireAdmin } from "../../lib/admin.server";
import type { AdminAuditEvent } from "../../lib/admin-types";
import {
  AdminError,
  EmptyState,
  formatDate,
  matchesText,
  PageHeader,
  shortId,
} from "./shared";
import type { Route } from "./+types/history";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Historique — Administration OPTA" },
    { name: "description", content: "Journal des opérations sensibles OPTA." },
  ];
}

type ActorOption = {
  id: string;
  email: string | null;
  display_name: string | null;
};

type AuditRow = AdminAuditEvent & { actorLabel: string };

export async function loader({ context, request }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  const auth = await requireAdmin(env, request);
  if (auth instanceof Response) return auth;

  const url = new URL(request.url);
  const q = (url.searchParams.get("q") ?? "").trim();

  try {
    const [events, actors] = await Promise.all([
      adminSelect<AdminAuditEvent>(auth, "audit_events", {
        select: "id,actor_id,entity_type,entity_id,action,reason,metadata,created_at",
        order: "created_at.desc",
        limit: "500",
      }),
      adminSelect<ActorOption>(auth, "profiles", {
        select: "id,email,display_name",
        limit: "1000",
      }),
    ]);

    const actorLabels = new Map(actors.map((actor) => [
      actor.id,
      actor.display_name || actor.email || shortId(actor.id),
    ]));
    const rows: AuditRow[] = events
      .map((event) => ({
        ...event,
        actorLabel: event.actor_id ? actorLabels.get(event.actor_id) ?? shortId(event.actor_id) : "Système",
      }))
      .filter((event) => matchesText(
        [
          event.actorLabel,
          event.entity_type,
          event.entity_id,
          event.action,
          event.reason,
          JSON.stringify(event.metadata ?? {}),
        ],
        q,
      ));

    return data({ events: rows, q, error: null }, { headers: auth.headers });
  } catch (error) {
    console.error("Admin audit load failed", error);
    return data(
      { events: [] as AuditRow[], q, error: "L'historique n'a pas pu être chargé." },
      { headers: auth.headers },
    );
  }
}

export default function AdminHistoryPage() {
  const { events, q, error } = useLoaderData<typeof loader>();

  return (
    <>
      <PageHeader
        title="Historique"
        description="Journal des actions sensibles : changements de statut, rôles, catégories et candidatures. Les 500 derniers événements sont affichés."
      />

      {error ? <AdminError>{error}</AdminError> : null}

      <Form className="admin-filters" method="get">
        <label>
          Rechercher
          <input
            name="q"
            type="search"
            defaultValue={q}
            placeholder="Acteur, action, entité, motif ou métadonnées"
          />
        </label>
        <div className="admin-filter-actions">
          <button className="admin-button admin-button-primary" type="submit">Filtrer</button>
          <Link className="admin-text-link" to="/admin/historique">Réinitialiser</Link>
        </div>
      </Form>

      {events.length === 0 ? (
        <EmptyState
          title="Aucun événement"
          description="Aucune opération auditée ne correspond à cette recherche."
        />
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Acteur</th>
                <th>Action</th>
                <th>Entité</th>
                <th>Motif</th>
                <th>Détails</th>
              </tr>
            </thead>
            <tbody>
              {events.map((event) => (
                <tr key={event.id}>
                  <td>{formatDate(event.created_at)}</td>
                  <td>{event.actorLabel}</td>
                  <td><code>{event.action}</code></td>
                  <td>
                    <strong>{event.entity_type}</strong>
                    <small className="admin-cell-note" title={event.entity_id}>
                      <code>{shortId(event.entity_id)}</code>
                    </small>
                  </td>
                  <td className="admin-cell-wrap">{event.reason || "—"}</td>
                  <td>
                    <details className="admin-detail">
                      <summary>Voir</summary>
                      <p><strong>ID entité :</strong> <code>{event.entity_id}</code></p>
                      <pre className="admin-json">
                        {JSON.stringify(event.metadata ?? {}, null, 2)}
                      </pre>
                    </details>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
