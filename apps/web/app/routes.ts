import { type RouteConfig, index, route } from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("catalogue", "routes/catalogue.tsx"),
  route("catalogue/:slug", "routes/product-detail.tsx"),
  route("wishlist", "routes/wishlist.tsx"),
  route("panier", "routes/cart.tsx"),
  route("checkout", "routes/checkout.tsx"),
  route("suivi", "routes/order-tracking.tsx"),
  route("historique-commandes", "routes/order-history.tsx"),
  route("commande/:reference", "routes/order-confirmation.tsx"),
  route("connexion", "routes/login.tsx"),
  route("mot-de-passe-oublie", "routes/forgot-password.tsx"),
  route("inscription", "routes/register.tsx"),
  route("compte", "routes/account.tsx"),
  route("vendeur/tableau-de-bord", "routes/seller-dashboard.tsx"),
  route("vendeur/soumettre-produit", "routes/seller-product-submission.tsx"),
  route("admin/tableau-de-bord", "routes/admin-dashboard.tsx"),
  route("vendeurs", "routes/sellers.tsx"),
  route("vendeurs/candidature", "routes/seller-application.tsx"),
  route("livreurs/candidature", "routes/courier-application.tsx"),
  route("confidentialite", "routes/privacy.tsx"),
] satisfies RouteConfig;
