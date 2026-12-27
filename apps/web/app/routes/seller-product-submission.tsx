import { useState, useRef } from "react";
import { Link, useLoaderData, redirect } from "react-router";
import { cloudflareContext } from "../lib/cloudflare-context";
import { getUser, getAuthCookies, getSupabaseAuthConfig } from "../lib/auth";
import { SiteHeader } from "../components/site-header";
import { SiteFooter } from "../components/site-footer";
import type { Route } from "./+types/seller-product-submission";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Soumettre un produit — OPTA Madagascar" },
    { name: "description", content: "Ajoutez vos produits au catalogue OPTA." },
    { property: "og:type", content: "website" },
    { property: "og:site_name", content: "OPTA Madagascar" },
    { property: "og:title", content: "Soumettre un produit — OPTA Madagascar" },
    { name: "twitter:card", content: "summary" },
  ];
}

export async function loader({ context, request }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  const { accessToken } = getAuthCookies(request);
  if (!accessToken) {
    return redirect("/connexion");
  }

  const user = await getUser(env, accessToken);
  if (!user) {
    return redirect("/connexion");
  }

  const config = getSupabaseAuthConfig(env);
  return { user, configured: !!config, env };
}

export default function SellerProductSubmissionPage() {
  const { user, env } = useLoaderData<typeof loader>();

  const [form, setForm] = useState({
    title: "",
    description: "",
    origin: "made_in_madagascar",
    price_mga: 0,
    stock_quantity: 0,
    product_type: "article",
    cover_image_url: "",
  });

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const titleRef = useRef<HTMLInputElement>(null);
  const priceRef = useRef<HTMLInputElement>(null);
  const descRef = useRef<HTMLTextAreaElement>(null);

  function formatOrigin(value: string): string {
    const labels: Record<string, string> = {
      made_in_madagascar: "Fabriqué à Madagascar",
      transformed_in_madagascar: "Transformé à Madagascar",
      imported: "Importé",
      to_confirm: "Origine à confirmer",
    };
    return labels[value] || value;
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    const data = {
      title: form.title.trim(),
      description: form.description.trim(),
      origin: form.origin,
      price_mga: form.price_mga,
      stock_quantity: form.stock_quantity,
      product_type: form.product_type,
      seller_profile_id: user.id,
    };

    // Validate required fields
    if (!data.title) {
      setError("Le titre est requis.");
      setSubmitting(false);
      return;
    }
    if (data.price_mga < 0) {
      setError("Le prix doit être positif.");
      setSubmitting(false);
      return;
    }
    if (data.stock_quantity < 0) {
      setError("La quantité ne peut pas être négative.");
      setSubmitting(false);
      return;
    }

    // Submit to Supabase via REST API
    const config = getSupabaseAuthConfig(env);
    if (!config) {
      setError("Service non configuré.");
      setSubmitting(false);
      return;
    }

    try {
      const res = await fetch(`${config.url}/rest/v1/product_submissions`, {
        method: "POST",
        headers: {
          apikey: config.anonKey,
          Authorization: `Bearer ${config.anonKey}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          title: data.title,
          description: data.description,
          origin: data.origin,
          price_mga: data.price_mga,
          stock_quantity: data.stock_quantity,
          product_type: data.product_type,
          status: "draft",
          seller_profile_id: data.seller_profile_id,
        }),
      });

      const result = (await res.json()) as { msg?: string; error_description?: string } | undefined;
      if (!res.ok) {
        setError(result?.msg || result?.error_description || "Erreur lors de la soumission.");
        setSubmitting(false);
        return;
      }

      // Reset form
      setForm({
        title: "",
        description: "",
        origin: "made_in_madagascar",
        price_mga: 0,
        stock_quantity: 0,
        product_type: "article",
        cover_image_url: "",
      });
      setSubmitting(false);
    } catch {
      setError("Erreur réseau. Réessayez.");
      setSubmitting(false);
    }
  }

  return (
    <section className="seller-product-submission" aria-label="Soumettre un produit">
      <header className="seller-product-submission-header">
        <h1>Soumettre un produit</h1>
        <p>Ajoutez vos produits au catalogue OPTA</p>
      </header>

      {error ? (
        <p className="application-error">{error}</p>
      ) : null}

      <form className="seller-product-submission-form" onSubmit={handleSubmit} noValidate>
        <div className="form-grid">
          <div className="form-group">
            <label>Titre du produit *</label>
            <input
              ref={titleRef}
              type="text"
              name="title"
              required
              autoComplete="name"
              placeholder="Ex: Kit scolaire primaire"
              value={form.title}
              onChange={(e) =>
                setForm({ ...form, title: e.target.value })}
            />
          </div>

          <div className="form-group">
            <label>Description *</label>
            <textarea
              ref={descRef}
              name="description"
              required
              rows={3}
              autoComplete="description"
              placeholder="Description détaillée du produit"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            ></textarea>
          </div>

          <div className="form-group">
            <label>Prix (MGA) *</label>
            <input
              ref={priceRef}
              type="number"
              name="price_mga"
              min={0}
              required
              autoComplete="price"
              value={form.price_mga}
              onChange={(e) =>
                setForm({ ...form, price_mga: parseInt(e.target.value) || 0 })}
            />
          </div>

          <div className="form-group">
            <label>Quantité en stock</label>
            <input
              type="number"
              name="stock_quantity"
              min={0}
              value={form.stock_quantity}
              onChange={(e) =>
                setForm({ ...form, stock_quantity: parseInt(e.target.value) || 0 })}
            />
          </div>

          <div className="form-group">
            <label>Origine *</label>
            <select
              name="origin"
              value={form.origin}
              onChange={(e) => setForm({ ...form, origin: e.target.value })}>
              <option value="made_in_madagascar">Fabriqué à Madagascar</option>
              <option value="transformed_in_madagascar">Transformé à Madagascar</option>
              <option value="imported">Importé</option>
              <option value="to_confirm">Origine à confirmer</option>
            </select>
          </div>

          <div className="form-group">
            <label>Type de produit *</label>
            <select
              name="product_type"
              value={form.product_type}
              onChange={(e) =>
                setForm({ ...form, product_type: e.target.value })}>
              <option value="article">Article simple</option>
              <option value="kit">Kit (composé de plusieurs articles)</option>
            </select>
          </div>
        </div>

        <button
          type="submit"
          className="button button-primary"
          disabled={submitting}
        >
          {submitting ? "Soumission en cours..." : "Publier le produit"}
        </button>
      </form>

      <Link className="button button-light" to="/compte">
        Retour au tableau de bord
      </Link>
    </section>
  );
}
