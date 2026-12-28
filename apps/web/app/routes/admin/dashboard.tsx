import { data, Link, useLoaderData } from "react-router";
import { cloudflareContext } from "../../lib/cloudflare-context";
import { adminRpc, requireAdmin } from "../../lib/admin.server";
import type { AdminStats } from "../../lib/admin-types";
import { AdminError, formatMga, PageHeader } from "./shared";
import type { Route } from "./+types/dashboard";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Tableau de bord — Administration OPTA" },
    { name: "description", content: "Vue d'ensemble de l'administration OPTA." },
  ];
}

export async function loader({ context, request }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  const auth = await requireAdmin(env, request);
  if (auth instanceof Response) return auth;

  try {
    const stats = await adminRpc<AdminStats>(auth, "admin_dashboard_stats", {});
    return data({ stats, adminEmail: auth.profile.email ?? auth.user.email, error: null }, { headers: auth.headers });
  } catch (error) {
    console.error("Admin dashboard load failed", error);
    return data(
      { stats: null, adminEmail: auth.profile.email ?? auth.user.email, error: "Les indicateurs n'ont pas pu être chargés." },
      { headers: auth.headers },
    );
  }
}

function StatCard({ label, value, detail }: { label: string; value: string | number; detail?: string }) {
  return (
    <article className="admin-stat-card">
      <p className="admin-stat-label">{label}</p>
      <strong className="admin-stat-value">{value}</strong>
      {detail ? <p className="admin-stat-detail">{detail}</p> : null}
    </article>
  );
}

export default function AdminDashboardPage() {
  const { stats, adminEmail, error } = useLoaderData<typeof loader>();

  return (
    <>
      <PageHeader
        title="Tableau de bord"
        description="Les chiffres ci-dessous sont lus en direct dans la base OPTA. Aucune statistique n'est simulée."
        actions={
          <Link className="admin-button admin-button-primary" to="/admin/produits/nouveau">
            Publier un produit
          </Link>
        }
      />

      {error ? <AdminError>{error}</AdminError> : null}

      {stats ? (
        <>
          <p className="admin-session-note">
            Connecté en tant que <strong>{adminEmail}</strong>.
          </p>

          <section className="admin-section" aria-labelledby="dashboard-catalog-title">
            <div className="admin-section-heading">
              <div>
                <p className="admin-eyebrow">Catalogue</p>
                <h2 id="dashboard-catalog-title">Offre et publication</h2>
              </div>
              <Link className="admin-text-link" to="/admin/produits">Gérer les produits</Link>
            </div>
            <div className="admin-stat-grid">
              <StatCard
                label="Produits"
                value={stats.products_total}
                detail={`${stats.products_published} publié${stats.products_published > 1 ? "s" : ""}`}
              />
              <StatCard
                label="Catégories"
                value={stats.categories_total}
                detail={`${stats.categories_active} active${stats.categories_active > 1 ? "s" : ""}`}
              />
              <StatCard
                label="Fiches produit en attente"
                value={stats.product_submissions_pending}
                detail={`${stats.quality_checks_pending} contrôle${stats.quality_checks_pending > 1 ? "s" : ""} en attente`}
              />
            </div>
          </section>

          <section className="admin-section" aria-labelledby="dashboard-commerce-title">
            <div className="admin-section-heading">
              <div>
                <p className="admin-eyebrow">Commerce</p>
                <h2 id="dashboard-commerce-title">Commandes et encaissements</h2>
              </div>
              <Link className="admin-text-link" to="/admin/commandes">Voir les commandes</Link>
            </div>
            <div className="admin-stat-grid">
              <StatCard
                label="Commandes"
                value={stats.orders_total}
                detail={`${stats.orders_open} en cours`}
              />
              <StatCard label="Commandes livrées" value={stats.orders_delivered} />
              <StatCard
                label="COD collecté"
                value={formatMga(stats.cod_collected_mga)}
                detail={`${stats.delivery_missions_open} mission${stats.delivery_missions_open > 1 ? "s" : ""} ouverte${stats.delivery_missions_open > 1 ? "s" : ""}`}
              />
            </div>
          </section>

          <section className="admin-section" aria-labelledby="dashboard-partners-title">
            <div className="admin-section-heading">
              <div>
                <p className="admin-eyebrow">Partenaires et support</p>
                <h2 id="dashboard-partners-title">Demandes et comptes</h2>
              </div>
              <Link className="admin-text-link" to="/admin/demandes">Ouvrir les demandes</Link>
            </div>
            <div className="admin-stat-grid">
              <StatCard label="Utilisateurs" value={stats.users_total} detail="Comptes Auth profilés" />
              <StatCard
                label="Candidatures vendeurs"
                value={stats.seller_applications_pending}
                detail="en attente de traitement"
              />
              <StatCard
                label="Candidatures livreurs"
                value={stats.courier_applications_pending}
                detail="en attente de traitement"
              />
            </div>
          </section>

          <section className="admin-section" aria-labelledby="dashboard-audit-title">
            <div className="admin-section-heading">
              <div>
                <p className="admin-eyebrow">Traçabilité</p>
                <h2 id="dashboard-audit-title">Journal des opérations</h2>
              </div>
              <Link className="admin-text-link" to="/admin/historique">Consulter l'historique</Link>
            </div>
            <div className="admin-stat-grid">
              <StatCard label="Événements audités" value={stats.audit_events_total} />
              <StatCard label="Contrôles qualité en attente" value={stats.quality_checks_pending} />
            </div>
          </section>
        </>
      ) : null}
    </>
  );
}
