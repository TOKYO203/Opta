import { redirect } from "react-router";
import type { Route } from "./+types/admin-dashboard";

export function meta({}: Route.MetaArgs) {
  return [{ title: "Administration — OPTA Madagascar" }];
}

export function loader() {
  return redirect("/admin");
}

export default function LegacyAdminRedirect() {
  return null;
}
