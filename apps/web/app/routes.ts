import { type RouteConfig, index, route } from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("catalogue", "routes/catalogue.tsx"),
  route("vendeurs", "routes/sellers.tsx"),
  route("vendeurs/candidature", "routes/seller-application.tsx"),
  route("livreurs/candidature", "routes/courier-application.tsx"),
  route("confidentialite", "routes/privacy.tsx"),
  route("*", "routes/not-found.tsx"),
] satisfies RouteConfig;
