import { Link, useLoaderData } from "react-router";
import { cloudflareContext } from "../lib/cloudflare-context";
import { getSupabaseConfig } from "../lib/supabase";
import { SiteHeader } from "../components/site-header";
import { SiteFooter } from "../components/site-footer";
import type { Route } from "./+types/order-tracking";

export function meta({}: Route.MetaArgs) {
  return [{ title: "Suivi de commande — OPTA Madagascar" }, { name: "description", content: "Suivi sécurisé des commandes OPTA." }];
}
export async function loader({ context, request }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  const config = getSupabaseConfig(env);
  const url = new URL(request.url);
  return { reference: (url.searchParams.get("reference") ?? "").trim(), configured: !!config };
}
export default function OrderTrackingPage() {
  const { reference } = useLoaderData<typeof loader>();
  return (
    <>
      <SiteHeader />
      <main className="container order-tracking" id="main-content" tabIndex={-1} aria-label="Suivi de commande">
        <header className="order-header">
          <p className="eyebrow"><span className="status-dot" /> Suivi de commande</p>
          <h1>Suivi de votre commande</h1>
        </header>
        <p className="application-note" role="status">
          Le suivi en ligne est temporairement suspendu. Une référence seule ne
          permet pas de vérifier votre identité et ne doit pas donner accès à vos
          coordonnées ni à votre adresse. Le suivi sera réactivé avec une session
          propriétaire ou une vérification OTP.
        </p>
        {reference ? <p className="order-tracking-reference">Référence demandée : {reference}</p> : null}
        <Link className="button button-primary" to="/">Retour à l'accueil</Link>
      </main>
      <SiteFooter />
    </>
  );
}
