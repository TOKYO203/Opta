import { data, Form, Link, redirect, useActionData, useLoaderData } from "react-router";
import { cloudflareContext } from "../lib/cloudflare-context";
import {
  friendlySellerError,
  requireSeller,
  requireSellerAction,
  sellerRpc,
  sellerSelect,
} from "../lib/seller.server";
import {
  MAX_PRODUCT_IMAGE_BYTES,
  MAX_PRODUCT_IMAGE_TOTAL_BYTES,
  MAX_PRODUCT_IMAGES,
  PRODUCT_IMAGE_ACCEPT,
  PRODUCT_IMAGE_BUCKET,
  PRODUCT_IMAGE_EXTENSIONS,
} from "../lib/product-images";
import { ORIGIN_LABELS, SUBMISSION_STATUS_LABELS } from "../lib/admin-types";
import { SiteHeader } from "../components/site-header";
import { SiteFooter } from "../components/site-footer";
import type { Route } from "./+types/seller-product-submission";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Soumettre un produit — OPTA Madagascar" },
    { name: "description", content: "Soumission de produits vendeurs OPTA." },
  ];
}

type CategoryRow = { id: string; name: string; slug: string };
type SubmissionImage = {
  id: string;
  url: string;
  alt_text: string | null;
  sort_order: number;
  is_cover: boolean;
};
type SubmissionCheck = {
  result: string;
  findings: string | null;
  reviewed_at: string | null;
  created_at: string;
};
type SubmissionRow = {
  id: string;
  title: string;
  short_description: string | null;
  description: string | null;
  category_id: string | null;
  product_type: string;
  origin: string;
  price_mga: number | null;
  stock_quantity: number;
  status: string;
  product_submission_images: SubmissionImage[] | null;
  quality_checks: SubmissionCheck[] | null;
};

type SellerUploadContext = {
  accessToken: string;
  config: { url: string; anonKey: string };
  sellerProfileId: string;
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function loader({ context, request }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  const auth = await requireSeller(env, request);
  if (auth instanceof Response) return auth;

  const url = new URL(request.url);
  const requestedId = (url.searchParams.get("id") ?? "").trim();
  const id = UUID_PATTERN.test(requestedId) ? requestedId : "";
  const flashError = (url.searchParams.get("error") ?? "").trim().slice(0, 500) || null;

  try {
    const categories = await sellerSelect<CategoryRow>(auth, "categories", {
      select: "id,name,slug",
      is_active: "eq.true",
      order: "sort_order.asc",
      limit: "200",
    });

    let submission: SubmissionRow | null = null;
    if (id) {
      const rows = await sellerSelect<SubmissionRow>(auth, "product_submissions", {
        select:
          "id,title,short_description,description,category_id,product_type,origin,price_mga,stock_quantity,status,product_submission_images(id,url,alt_text,sort_order,is_cover),quality_checks(result,findings,reviewed_at,created_at)",
        id: `eq.${id}`,
        limit: "1",
      });
      submission = rows[0] ?? null;
      if (submission) {
        submission.product_submission_images = [...(submission.product_submission_images ?? [])].sort(
          (left, right) =>
            Number(right.is_cover) - Number(left.is_cover) || left.sort_order - right.sort_order,
        );
        submission.quality_checks = [...(submission.quality_checks ?? [])].sort((left, right) =>
          (right.reviewed_at ?? right.created_at).localeCompare(left.reviewed_at ?? left.created_at),
        );
      }
    }

    return data(
      {
        categories,
        submission,
        notFound: Boolean(requestedId && !submission),
        flashError,
      },
      { headers: auth.headers },
    );
  } catch (error) {
    console.error("Seller product form load failed", error);
    return data(
      {
        categories: [],
        submission: null,
        notFound: false,
        flashError: "Le formulaire produit n'a pas pu être chargé.",
      },
      { headers: auth.headers },
    );
  }
}

function isFile(value: FormDataEntryValue): value is File {
  return typeof value === "object" && value !== null && "arrayBuffer" in value && "size" in value;
}

function backToEdit(id: string, message: string, headers: Headers): Response {
  return redirect(
    `/vendeur/soumettre-produit?id=${encodeURIComponent(id)}&error=${encodeURIComponent(message.slice(0, 500))}`,
    { headers },
  );
}

async function uploadSubmissionPhoto(
  auth: SellerUploadContext,
  file: File,
): Promise<string> {
  const extension = PRODUCT_IMAGE_EXTENSIONS[file.type];
  if (!extension) throw new Error("Format de photo non pris en charge.");
  if (file.size > MAX_PRODUCT_IMAGE_BYTES) throw new Error("Photo trop lourde (5 Mo maximum).");

  const storagePath = `submissions/${auth.sellerProfileId}/${crypto.randomUUID()}.${extension}`;
  const response = await fetch(
    `${auth.config.url}/storage/v1/object/${PRODUCT_IMAGE_BUCKET}/${storagePath}`,
    {
      method: "POST",
      headers: {
        apikey: auth.config.anonKey,
        Authorization: `Bearer ${auth.accessToken}`,
        "Content-Type": file.type,
        "x-upsert": "false",
      },
      body: await file.arrayBuffer(),
    },
  );
  if (!response.ok) throw new Error("L'envoi de la photo a échoué.");
  return storagePath;
}

async function deleteSubmissionPhoto(auth: { accessToken: string; config: { url: string; anonKey: string } }, storagePath: string) {
  try {
    await fetch(
      `${auth.config.url}/storage/v1/object/${PRODUCT_IMAGE_BUCKET}/${storagePath}`,
      {
        method: "DELETE",
        headers: {
          apikey: auth.config.anonKey,
          Authorization: `Bearer ${auth.accessToken}`,
        },
      },
    );
  } catch (error) {
    console.error("Seller submission image cleanup failed", error);
  }
}

export async function action({ context, request }: Route.ActionArgs) {
  const { env } = context.get(cloudflareContext);
  const auth = await requireSellerAction(env, request);
  if (auth instanceof Response) return auth;

  const formData = await request.formData();
  const textField = (name: string): string => {
    const value = formData.get(name);
    return typeof value === "string" ? value.trim() : "";
  };
  const requestedId = textField("id");
  const currentId = UUID_PATTERN.test(requestedId) ? requestedId : null;
  const intent = textField("intent") === "submit" ? "submit" : "save";
  const categoryId = textField("categoryId");
  const priceMga = Number.parseInt(textField("priceMga"), 10);
  const stockQuantity = Number.parseInt(textField("stockQuantity"), 10);

  if (
    !UUID_PATTERN.test(categoryId)
    || !Number.isSafeInteger(priceMga)
    || priceMga < 0
    || !Number.isInteger(stockQuantity)
    || stockQuantity < 0
  ) {
    return data(
      { error: "Vérifiez la catégorie, le prix et le stock du produit." },
      { headers: auth.headers },
    );
  }

  const photoFiles = formData.getAll("photos").filter(isFile).filter((file) => file.size > 0);
  let totalBytes = 0;
  for (const file of photoFiles) {
    if (!PRODUCT_IMAGE_EXTENSIONS[file.type] || file.size > MAX_PRODUCT_IMAGE_BYTES) {
      return data(
        { error: "Chaque photo doit être un JPEG, PNG, WebP ou AVIF de 5 Mo maximum." },
        { headers: auth.headers },
      );
    }
    totalBytes += file.size;
  }
  if (totalBytes > MAX_PRODUCT_IMAGE_TOTAL_BYTES) {
    return data(
      { error: "Le lot de photos dépasse 20 Mo." },
      { headers: auth.headers },
    );
  }

  let submissionId = currentId;
  try {
    const saved = await sellerRpc<unknown>(auth, "seller_save_submission", {
      p_id: currentId,
      p_title: textField("title"),
      p_short_description: textField("shortDescription") || null,
      p_description: textField("description"),
      p_category_id: categoryId,
      p_product_type: textField("productType"),
      p_origin: textField("origin"),
      p_price_mga: priceMga,
      p_stock_quantity: stockQuantity,
    });
    if (typeof saved === "string") submissionId = saved;
    else if (Array.isArray(saved) && typeof saved[0] === "string") submissionId = saved[0];
    if (!submissionId) throw new Error("Identifiant de produit manquant.");

    const removeIds = formData.getAll("removeImageIds").filter(
      (value): value is string => typeof value === "string" && UUID_PATTERN.test(value),
    );
    for (const imageId of removeIds) {
      const storagePath = await sellerRpc<string>(auth, "seller_remove_submission_image", {
        p_image_id: imageId,
      });
      if (typeof storagePath === "string") await deleteSubmissionPhoto(auth, storagePath);
    }

    const existingImages = await sellerSelect<{ id: string }>(auth, "product_submission_images", {
      select: "id",
      submission_id: `eq.${submissionId}`,
      limit: "20",
    });
    if (existingImages.length + photoFiles.length > MAX_PRODUCT_IMAGES) {
      return backToEdit(submissionId, "Un produit peut contenir 10 photos maximum.", auth.headers);
    }

    for (const file of photoFiles) {
      const storagePath = await uploadSubmissionPhoto(auth, file);
      try {
        await sellerRpc<unknown>(auth, "seller_add_submission_image", {
          p_submission_id: submissionId,
          p_url: storagePath,
          p_alt_text: file.name.slice(0, 200),
        });
      } catch (error) {
        await deleteSubmissionPhoto(auth, storagePath);
        throw error;
      }
    }

    if (intent === "submit") {
      await sellerRpc<null>(auth, "seller_submit_submission", {
        p_submission_id: submissionId,
      });
    }

    return redirect("/vendeur/tableau-de-bord");
  } catch (error) {
    console.error("Seller product save failed", error);
    if (submissionId) {
      return backToEdit(submissionId, friendlySellerError(error), auth.headers);
    }
    return data(
      { error: friendlySellerError(error) },
      { headers: auth.headers },
    );
  }
}

export default function SellerProductSubmissionPage() {
  const { categories, submission, notFound, flashError } = useLoaderData<typeof loader>();
  const actionData = useActionData<typeof action>();
  const error = actionData?.error ?? flashError;
  const editable = !submission || submission.status === "draft" || submission.status === "needs_changes";
  const latestCheck = submission?.quality_checks?.[0] ?? null;

  return (
    <>
      <SiteHeader />
      <main className="container" id="main-content" tabIndex={-1}>
        <section className="seller-product-form-page" aria-label="Formulaire produit vendeur">
          <a className="text-link application-back" href="/vendeur/tableau-de-bord">
            ← Retour au tableau de bord
          </a>
          <p className="eyebrow"><span className="status-dot" /> Espace vendeur</p>
          <h1>{submission ? "Modifier le produit" : "Soumettre un produit"}</h1>
          <p className="lead">
            Votre produit reste en brouillon jusqu'à la soumission. La publication
            publique n'est possible qu'après validation administrative.
          </p>

          {notFound ? (
            <div className="seller-form-state">
              <h2>Brouillon introuvable</h2>
              <p>Ce produit n'existe pas ou n'appartient pas à votre espace vendeur.</p>
              <Link className="button button-primary" to="/vendeur/tableau-de-bord">
                Retour au tableau de bord
              </Link>
            </div>
          ) : null}

          {error ? <p className="application-error" role="alert">{error}</p> : null}

          {submission && !editable ? (
            <div className="seller-form-state">
              <h2>Ce produit ne peut plus être modifié</h2>
              <p>
                Statut actuel : <strong>{SUBMISSION_STATUS_LABELS[submission.status] ?? submission.status}</strong>.
                {latestCheck?.findings ? ` Dernier motif : ${latestCheck.findings}` : ""}
              </p>
              <Link className="button button-primary" to="/vendeur/tableau-de-bord">
                Retour au tableau de bord
              </Link>
            </div>
          ) : null}

          {!notFound && editable ? (
            <>
              {submission?.status === "needs_changes" && latestCheck?.findings ? (
                <p className="application-error" role="status">
                  <strong>Correction demandée :</strong> {latestCheck.findings}
                </p>
              ) : null}

              {categories.length === 0 ? (
                <p className="application-note">
                  Aucune catégorie active n'est disponible. Contactez l'administration
                  avant de soumettre un produit.
                </p>
              ) : null}

              <Form className="application-form seller-product-form" method="post" encType="multipart/form-data">
                <input type="hidden" name="id" value={submission?.id ?? ""} />

                <fieldset>
                  <legend>Identité du produit</legend>
                  <label>
                    Titre *
                    <input name="title" type="text" required minLength={2} maxLength={160} defaultValue={submission?.title ?? ""} />
                  </label>
                  <label>
                    Accroche courte
                    <input name="shortDescription" type="text" maxLength={300} defaultValue={submission?.short_description ?? ""} />
                  </label>
                  <label>
                    Description complète *
                    <textarea name="description" required minLength={3} maxLength={5000} rows={6} defaultValue={submission?.description ?? ""} />
                  </label>
                </fieldset>

                <fieldset>
                  <legend>Catégorie et prix</legend>
                  <div className="form-grid">
                    <label>
                      Catégorie *
                      <select name="categoryId" required defaultValue={submission?.category_id ?? ""}>
                        <option value="" disabled>Choisir une catégorie</option>
                        {categories.map((category) => (
                          <option key={category.id} value={category.id}>{category.name}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Type de produit *
                      <select name="productType" required defaultValue={submission?.product_type ?? "individual"}>
                        <option value="individual">Article</option>
                        <option value="kit">Kit</option>
                      </select>
                    </label>
                    <label>
                      Origine *
                      <select name="origin" required defaultValue={submission?.origin ?? "to_confirm"}>
                        {Object.entries(ORIGIN_LABELS).map(([value, label]) => (
                          <option key={value} value={value}>{label}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Prix de vente (MGA) *
                      <input name="priceMga" type="number" required min={0} max={1000000000000} step={1} defaultValue={submission?.price_mga ?? ""} />
                    </label>
                    <label>
                      Stock disponible *
                      <input name="stockQuantity" type="number" required min={0} max={1000000} step={1} defaultValue={submission?.stock_quantity ?? 0} />
                    </label>
                  </div>
                </fieldset>

                <fieldset>
                  <legend>Photos du produit</legend>
                  {submission?.product_submission_images?.length ? (
                    <div className="seller-form-images">
                      {submission.product_submission_images.map((image) => (
                        <label className="seller-form-image" key={image.id}>
                          <img src={`/media-submission/${image.id}`} alt={image.alt_text ?? submission.title} loading="lazy" />
                          <span>
                            <input type="checkbox" name="removeImageIds" value={image.id} />
                            Supprimer cette photo
                          </span>
                        </label>
                      ))}
                    </div>
                  ) : (
                    <p className="application-note">Aucune photo pour le moment.</p>
                  )}
                  <label>
                    Ajouter des photos
                    <input name="photos" type="file" accept={PRODUCT_IMAGE_ACCEPT} multiple />
                    <span className="application-note">
                      JPEG, PNG, WebP ou AVIF · 5 Mo maximum par photo · 10 photos maximum par produit.
                    </span>
                  </label>
                </fieldset>

                <div className="seller-form-actions">
                  <button className="button button-light" type="submit" name="intent" value="save">
                    Enregistrer le brouillon
                  </button>
                  <button className="button button-primary" type="submit" name="intent" value="submit">
                    Soumettre à validation
                  </button>
                </div>
              </Form>
            </>
          ) : null}
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
