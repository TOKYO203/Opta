import { Link, NavLink, Outlet, useNavigation } from "react-router";
import "./admin.css";

const navigation = [
  {
    label: "Pilotage",
    items: [
      { to: "/admin", label: "Tableau de bord", mark: "◈", end: true },
      { to: "/admin/commandes", label: "Commandes", mark: "▤" },
      { to: "/admin/demandes", label: "Demandes en attente", mark: "◌" },
    ],
  },
  {
    label: "Catalogue",
    items: [
      { to: "/admin/produits", label: "Produits", mark: "▦" },
      { to: "/admin/categories", label: "Catégories", mark: "▥" },
    ],
  },
  {
    label: "Partenaires",
    items: [
      { to: "/admin/utilisateurs", label: "Utilisateurs", mark: "◎" },
      { to: "/admin/vendeurs", label: "Vendeurs", mark: "⌂" },
      { to: "/admin/livreurs", label: "Livreurs", mark: "↗" },
    ],
  },
  {
    label: "Système",
    items: [{ to: "/admin/historique", label: "Historique", mark: "≋" }],
  },
];

function SidebarNavigation() {
  return (
    <nav aria-label="Navigation du back-office">
      {navigation.map((group) => (
        <div className="admin-nav-group" key={group.label}>
          <p className="admin-nav-heading">{group.label}</p>
          {group.items.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={"end" in item ? item.end : false}
              className={({ isActive }) =>
                isActive ? "admin-nav-link is-active" : "admin-nav-link"
              }
            >
              <span className="admin-nav-mark" aria-hidden="true">{item.mark}</span>
              {item.label}
            </NavLink>
          ))}
        </div>
      ))}
    </nav>
  );
}

export default function AdminLayout() {
  const navigationState = useNavigation();
  const isLoading = navigationState.state !== "idle";

  return (
    <div className="admin-shell" aria-busy={isLoading}>
      <div className="admin-progress" data-visible={isLoading} aria-hidden="true" />

      <aside className="admin-sidebar">
        <Link className="admin-brand" to="/admin" aria-label="OPTA administration, accueil">
          OPT<span>A</span>
          <small>console</small>
        </Link>

        <SidebarNavigation />

        <div className="admin-sidebar-footer">
          <Link className="admin-side-link" to="/">Retour au site</Link>
          <form method="post" action="/compte">
            <input type="hidden" name="action" value="logout" />
            <button className="admin-side-link admin-side-button" type="submit">
              Déconnexion
            </button>
          </form>
        </div>
      </aside>

      <div className="admin-workspace">
        <header className="admin-topbar">
          <div className="admin-mobile-nav">
            <details>
              <summary>Navigation</summary>
              <div className="admin-mobile-panel">
                <SidebarNavigation />
                <Link className="admin-side-link" to="/">Retour au site</Link>
                <form method="post" action="/compte">
                  <input type="hidden" name="action" value="logout" />
                  <button className="admin-side-link admin-side-button" type="submit">
                    Déconnexion
                  </button>
                </form>
              </div>
            </details>
          </div>
          <div className="admin-topbar-title">
            <span className="admin-topbar-kicker">Back-office</span>
            <strong>OPTA Madagascar</strong>
          </div>
          <span className="admin-topbar-note">Données réelles</span>
        </header>

        <main className="admin-content" id="main-content" tabIndex={-1}>
          {isLoading ? (
            <p className="admin-loading" role="status">Chargement des données…</p>
          ) : null}
          <Outlet />
        </main>
      </div>
    </div>
  );
}
