import { Link, redirect } from "react-router";
import { cloudflareContext } from "../lib/cloudflare-context";
import { getUser, getAuthCookies } from "../lib/auth";
import type { Route } from "./+types/order-history";

export function meta({}: Route.MetaArgs) {
  return [{ title: "Historique des commandes — OPTA Madagascar" }, { name: "description", content: "Historique privé des commandes OPTA." }];
}
export async function loader({ context, request }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  const { accessToken } = getAuthCookies(request);
  if (!accessToken) return redirect("/connexion");
  const user = await getUser(env, accessToken);
  if (!user) return redirect("/connexion");
  return { email: user.email };
}
export default function OrderHistoryPage() {
  return <section className="order-history-page" aria-label="Historique des commandes">
    <header className="order-history-header"><h1>Historique des commandes</h1></header>
    <p className="application-note" role="status">
      L'historique est temporairement indisponible. Il sera réactivé après
      l'implémentation d'un accès propriétaire authentifié et d'une API serveur.
      La recherche publique par téléphone ou référence est désactivée pour
      protéger les données personnelles.
    </p>
    <Link className="button button-light" to="/compte">Retour à mon compte</Link>
  </section>;
}
