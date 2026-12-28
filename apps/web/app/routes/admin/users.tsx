import { data, Form, Link, useActionData, useLoaderData } from "react-router";
import { cloudflareContext } from "../../lib/cloudflare-context";
import { adminRpc, adminSelect, friendlyAdminError, requireAdmin, requireAdminAction } from "../../lib/admin.server";
import type { AdminCourierApplication, AdminSellerProfile, ProfileRole, UserProfile } from "../../lib/admin-types";
import { PROFILE_ROLE_LABELS } from "../../lib/admin-types";
import {
  ActionFeedback,
  AdminError,
  EmptyState,
  formatDate,
  matchesText,
  PageHeader,
  StatusBadge,
} from "./shared";
import type { Route } from "./+types/users";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Utilisateurs — Administration OPTA" },
    { name: "description", content: "Gestion des comptes et des rôles OPTA." },
  ];
}

type CourierOption = Pick<AdminCourierApplication, "id" | "reference" | "full_name" | "status">;

export async function loader({ context, request }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  const auth = await requireAdmin(env, request);
  if (auth instanceof Response) return auth;

  const url = new URL(request.url);
  const q = (url.searchParams.get("q") ?? "").trim();
  const role = (url.searchParams.get("role") ?? "").trim();

  try {
    const [profiles, sellerProfiles, courierApplications] = await Promise.all([
      adminSelect<UserProfile>(auth, "profiles", {
        select: "id,email,display_name,role,seller_profile_id,courier_application_id,created_at,updated_at",
        order: "created_at.desc",
        limit: "500",
      }),
      adminSelect<AdminSellerProfile>(auth, "seller_profiles", {
        select: "id,application_id,display_name,status,created_at,updated_at",
        order: "display_name.asc",
        limit: "500",
      }),
      adminSelect<CourierOption>(auth, "courier_applications", {
        select: "id,reference,full_name,status",
        order: "created_at.desc",
        limit: "500",
      }),
    ]);

    const filteredProfiles = profiles.filter((profile) => {
      const matchesRole = !role || profile.role === role;
      return matchesRole && matchesText([profile.email, profile.display_name], q);
    });

    return data(
      {
        profiles: filteredProfiles,
        sellerProfiles,
        courierApplications,
        q,
        role,
        currentUserId: auth.profile.id,
        error: null,
      },
      { headers: auth.headers },
    );
  } catch (error) {
    console.error("Admin users load failed", error);
    return data(
      {
        profiles: [] as UserProfile[],
        sellerProfiles: [] as AdminSellerProfile[],
        courierApplications: [] as CourierOption[],
        q,
        role,
        currentUserId: auth.profile.id,
        error: "Les utilisateurs n'ont pas pu être chargés.",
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
  const userId = String(form.get("userId") ?? "").trim();
  const role = String(form.get("role") ?? "").trim() as ProfileRole;
  const sellerProfileId = String(form.get("sellerProfileId") ?? "").trim() || null;
  const courierApplicationId = String(form.get("courierApplicationId") ?? "").trim() || null;

  if (!userId || !role) {
    return data({ error: "Utilisateur ou rôle manquant." }, { headers: auth.headers });
  }

  try {
    await adminRpc<UserProfile>(auth, "admin_update_user_profile", {
      p_user_id: userId,
      p_role: role,
      p_seller_profile_id: sellerProfileId,
      p_courier_application_id: courierApplicationId,
    });
    return data({ ok: true, message: "Le rôle de l'utilisateur a été mis à jour." }, { headers: auth.headers });
  } catch (error) {
    console.error("Admin user update failed", error);
    return data({ error: friendlyAdminError(error) }, { headers: auth.headers });
  }
}

export default function AdminUsersPage() {
  const { profiles, sellerProfiles, courierApplications, q, role, currentUserId, error } = useLoaderData<typeof loader>();
  const actionData = useActionData<typeof action>();

  const sellerById = new Map(sellerProfiles.map((profile) => [profile.id, profile]));
  const courierById = new Map(courierApplications.map((application) => [application.id, application]));
  const activeSellerProfiles = sellerProfiles.filter((profile) => profile.status === "active");
  const approvedCouriers = courierApplications.filter((application) => application.status === "approved");

  return (
    <>
      <PageHeader
        title="Utilisateurs"
        description="Gérez les rôles applicatifs et les liens vers les profils vendeurs ou livreurs. Le rôle administrateur est contrôlé côté serveur."
      />

      <ActionFeedback data={actionData} />
      {error ? <AdminError>{error}</AdminError> : null}

      <Form className="admin-filters" method="get">
        <label>
          Rechercher
          <input name="q" type="search" defaultValue={q} placeholder="Email ou nom" />
        </label>
        <label>
          Rôle
          <select name="role" defaultValue={role}>
            <option value="">Tous les rôles</option>
            {(Object.entries(PROFILE_ROLE_LABELS) as Array<[ProfileRole, string]>).map(([value, label]) => (
              <option value={value} key={value}>{label}</option>
            ))}
          </select>
        </label>
        <div className="admin-filter-actions">
          <button className="admin-button admin-button-primary" type="submit">Filtrer</button>
          <Link className="admin-text-link" to="/admin/utilisateurs">Réinitialiser</Link>
        </div>
      </Form>

      {profiles.length === 0 ? (
        <EmptyState
          title="Aucun utilisateur"
          description="Aucun compte ne correspond aux filtres actuels."
        />
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Utilisateur</th>
                <th>Rôle</th>
                <th>Profil vendeur</th>
                <th>Candidature livreur</th>
                <th>Inscription</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {profiles.map((profile) => {
                const seller = profile.seller_profile_id ? sellerById.get(profile.seller_profile_id) : null;
                const courier = profile.courier_application_id ? courierById.get(profile.courier_application_id) : null;
                const isSelf = profile.id === currentUserId;

                return (
                  <tr key={profile.id}>
                    <td>
                      <strong>{profile.display_name || profile.email || "Utilisateur sans nom"}</strong>
                      <small className="admin-cell-note">{profile.email || "Email non renseigné"}</small>
                    </td>
                    <td>
                      <StatusBadge value={profile.role} labels={PROFILE_ROLE_LABELS} />
                    </td>
                    <td>{seller ? seller.display_name : "—"}</td>
                    <td>{courier ? courier.full_name : "—"}</td>
                    <td>{formatDate(profile.created_at)}</td>
                    <td>
                      {isSelf ? (
                        <span className="admin-form-note">Votre propre rôle ne peut pas être modifié ici.</span>
                      ) : (
                        <details className="admin-disclosure">
                          <summary>Gérer</summary>
                          <Form className="admin-stack-form" method="post">
                            <input type="hidden" name="userId" value={profile.id} />
                            <label>
                              Rôle
                              <select name="role" defaultValue={profile.role}>
                                {(Object.entries(PROFILE_ROLE_LABELS) as Array<[ProfileRole, string]>).map(([value, label]) => (
                                  <option value={value} key={value}>{label}</option>
                                ))}
                              </select>
                            </label>
                            <label>
                              Profil vendeur actif
                              <select name="sellerProfileId" defaultValue={profile.seller_profile_id ?? ""}>
                                <option value="">Aucun</option>
                                {activeSellerProfiles.map((sellerProfile) => (
                                  <option value={sellerProfile.id} key={sellerProfile.id}>
                                    {sellerProfile.display_name}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <label>
                              Candidature livreur approuvée
                              <select name="courierApplicationId" defaultValue={profile.courier_application_id ?? ""}>
                                <option value="">Aucune</option>
                                {approvedCouriers.map((application) => (
                                  <option value={application.id} key={application.id}>
                                    {application.full_name} — {application.reference}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <p className="admin-form-note">
                              Le rôle Vendeur exige un profil actif. Le rôle Livreur exige une candidature approuvée.
                            </p>
                            <button className="admin-button admin-button-primary" type="submit">
                              Mettre à jour
                            </button>
                          </Form>
                        </details>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
