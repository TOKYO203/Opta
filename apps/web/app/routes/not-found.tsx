import { data, Link } from "react-router";
import type { Route } from "./+types/not-found";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Page introuvable — OPTA Madagascar" },
    { name: "robots", content: "noindex" },
  ];
}

export function loader() {
  return data({}, { status: 404 });
}

export default function NotFound() {
  return (
    <main className="error-page" id="main-content" tabIndex={-1}>
      <Link className="brand" to="/">OPT<span>A</span></Link>
      <p className="eyebrow">OPTA · Madagascar</p>
      <h1>Page introuvable</h1>
      <p>Cette adresse ne correspond à aucune page OPTA.</p>
      <Link className="button button-primary" to="/">Retour à l’accueil</Link>
    </main>
  );
}
