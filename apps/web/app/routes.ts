import { type RouteConfig, index, route } from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("catalogue", "routes/catalogue.tsx"),
  route("vendeurs", "routes/sellers.tsx"),
] satisfies RouteConfig;
