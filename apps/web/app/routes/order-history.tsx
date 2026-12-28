import { Link, redirect, data } from "react-router";
import { cloudflareContext } from "../lib/cloudflare-context";
import { resolveAuthUser } from "../lib/auth";
import type { Route } from "./+types/order-history";

export function meta({}: Route.MetaArgs) {
  return [{ title: "Historique des commandes — OPTA Madagascar" }, { name: "description", content: "Historique privé des commandes OPTA." }];
}
export async function loader({ context, request }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  const { user, setCookieHeaders } = await resolveAuthUser(env, request);
  if (!user) {
    const headers: [string, string][] = setCookieHeaders.map((cookie) => ["Set-Cookie", cookie]);
    return redirect("/connexion", { headers });
  }
  const headers = new Headers();
  for (const cookie of setCookieHeaders) headers.append("Set-Cookie", cookie);
  return data({ email: user.email }, { headers });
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
