import { type RouteConfig, index, route } from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("catalogue", "routes/catalogue.tsx"),
  route("panier", "routes/cart.tsx"),
  route("checkout", "routes/checkout.tsx"),
  route("suivi", "routes/order-tracking.tsx"),
  route("commande/:reference", "routes/order-confirmation.tsx"),
  route("vendeurs", "routes/sellers.tsx"),
  route("vendeurs/candidature", "routes/seller-application.tsx"),
  route("livreurs/candidature", "routes/courier-application.tsx"),
  route("confidentialite", "routes/privacy.tsx"),
] satisfies RouteConfig;
