import { Link, redirect, data } from "react-router";
import { cloudflareContext } from "../lib/cloudflare-context";
import { resolveAuthUser } from "../lib/auth";
import { getProfile } from "../lib/profiles";
import type { Route } from "./+types/seller-product-submission";

export function meta({}: Route.MetaArgs) {
  return [{ title: "Soumettre un produit — OPTA Madagascar" }, { name: "description", content: "Soumission de produits vendeurs OPTA." }];
}

export async function loader({ context, request }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  const { user, accessToken, setCookieHeaders } = await resolveAuthUser(env, request);
  const headers = new Headers();
  for (const cookie of setCookieHeaders) headers.append("Set-Cookie", cookie);
  if (!user || !accessToken) return redirect("/connexion", { headers });

  const profile = await getProfile(env, accessToken, user.id);
  const role = profile?.role ?? user.appMetadata?.role;
  const sellerProfileId = profile?.seller_profile_id ?? user.appMetadata?.seller_profile_id;
  if (role !== "seller" || !sellerProfileId) return redirect("/compte", { headers });
  return data({ sellerProfileId }, { headers });
}

export default function SellerProductSubmissionPage() {
  return <section className="seller-product-submission" aria-label="Soumettre un produit">
    <header className="seller-product-submission-header">
      <h1>Soumettre un produit</h1>
      <p>Ajoutez vos produits au catalogue OPTA</p>
    </header>
    <p className="application-note" role="status">
      La soumission en ligne est temporairement suspendue pendant la mise en place
      de l'API serveur et du contrôle d'appartenance du profil vendeur. Aucun
      produit ne sera enregistré tant que ces contrôles ne seront pas actifs.
    </p>
    <Link className="button button-light" to="/vendeur/tableau-de-bord">Retour au tableau de bord</Link>
  </section>;
}
