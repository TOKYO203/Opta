import { Link, useLoaderData } from "react-router";
import type { Route } from "./+types/order-confirmation";

export function meta({}: Route.MetaArgs) {
  return [{ title: "Commande — OPTA Madagascar" }, { name: "description", content: "Information sur votre demande de commande." }];
}
export async function loader({ params, request }: Route.LoaderArgs) {
  const url = new URL(request.url);
  return {
    reference: (params.reference ?? url.searchParams.get("reference") ?? "").trim(),
  };
}
export default function OrderConfirmationPage() {
  const { reference } = useLoaderData<typeof loader>();
  return <section className="order-confirmation" aria-label="Information commande">
    <header className="order-header"><h1>Information de commande</h1></header>
    <p className="application-note" role="status">
      Cette page ne confirme pas qu'une commande a été enregistrée. Le service
      de commande est actuellement suspendu pendant la sécurisation de
      l'enregistrement transactionnel.
    </p>
    {reference ? <p>Référence affichée : {reference}</p> : null}
    <Link className="button button-primary" to="/catalogue">Retour au catalogue</Link>
  </section>;
}
