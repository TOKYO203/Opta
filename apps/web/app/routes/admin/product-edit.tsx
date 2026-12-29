import { data, Form, Link, redirect, useLoaderData } from "react-router";
import { cloudflareContext } from "../../lib/cloudflare-context";
import { adminRpc, adminSelect, friendlyAdminError, requireAdmin, requireAdminAction } from "../../lib/admin.server";
import type { AdminCategory, AdminProduct, AdminProductDetail } from "../../lib/admin-types";
import { toAdminProductImageUrl } from "../../lib/product-images";
import {
  deleteProductImages,
  loadAdminProduct,
  parseProductEditorForm,
  ProductFormError,
  uploadProductImages,
} from "../../lib/product-publishing.server";
import type { UploadedProductImage } from "../../lib/product-publishing.server";
import { AdminError, PageHeader } from "./shared";
import { ProductEditor } from "./product-editor";
import type { Route } from "./+types/product-edit";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Modifier un produit — Administration OPTA" },
    { name: "description", content: "Modifier, publier ou archiver un produit OPTA." },
  ];
}

function flashFromSearchParams(url: URL): string | null {
  if (url.searchParams.has("created") && url.searchParams.has("published")) {
    return "Le produit a été créé et publié dans le catalogue.";
  }
  if (url.searchParams.has("created")) return "Le produit a été créé en brouillon.";
  if (url.searchParams.has("saved")) return "Les modifications ont été enregistrées.";
  if (url.searchParams.has("published")) return "Le produit est publié dans le catalogue public.";
  if (url.searchParams.has("unpublished")) return "Le produit a été retiré du catalogue public.";
  if (url.searchParams.has("archived")) return "Le produit a été archivé.";
  if (url.searchParams.has("flags")) return "Les options d'affichage du produit ont été enregistrées.";
  return null;
}

export async function loader({ context, request, params }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  const auth = await requireAdmin(env, request);
  if (auth instanceof Response) return auth;

  const productId = params.id;
  try {
    const [detail, categories] = await Promise.all([
      loadAdminProduct(auth, productId),
      adminSelect<AdminCategory>(auth, "categories", {
        select: "id,name,slug,description,sort_order,is_active",
        order: "sort_order.asc",
      }),
    ]);
    const displayDetail: AdminProductDetail = {
      ...detail,
      images: detail.images.map((image) => ({
        ...image,
        url: toAdminProductImageUrl(image),
      })),
    };
    return data(
      {
        detail: displayDetail,
        categories,
        flash: flashFromSearchParams(new URL(request.url)),
        error: null,
      },
      { headers: auth.headers },
    );
  } catch (error) {
    console.error("Admin product edit load failed", error);
    return data(
      {
        detail: null as AdminProductDetail | null,
        categories: [] as AdminCategory[],
        flash: null,
        error: "Le produit n'a pas pu être chargé.",
      },
      { headers: auth.headers },
    );
  }
}

type ProductEditorActionData = {
  error?: string;
};

export async function action({ context, request, params }: Route.ActionArgs) {
  const { env } = context.get(cloudflareContext);
  const auth = await requireAdminAction(env, request);
  if (auth instanceof Response) return auth;

  const productId = params.id;
  const form = await request.formData();
  const intent = String(form.get("intent") ?? "").trim();

  const failure = (message: string) =>
    data<ProductEditorActionData>({ error: message }, { headers: auth.headers });

  if (intent === "flags") {
    try {
      await adminRpc<AdminProduct>(auth, "admin_set_product_flags", {
        p_product_id: productId,
        p_is_demo: form.get("is_demo") === "on",
        p_is_featured: form.get("is_featured") === "on",
      });
      return redirect(`/admin/produits/${productId}?flags=1`, { headers: auth.headers });
    } catch (error) {
      console.error("Admin product flags update failed", error);
      return failure(friendlyAdminError(error));
    }
  }

  if (intent === "unpublish" || intent === "archive" || intent === "delete") {
    if (intent === "delete") {
      if (form.get("confirm") !== "on") {
        return failure("Cochez la case de confirmation avant de supprimer ce produit.");
      }
      try {
        const current = await loadAdminProduct(auth, productId);
        await adminRpc<void>(auth, "admin_delete_product", {
          p_product_id: productId,
          p_confirmed: true,
        });
        await deleteProductImages(
          auth,
          current.images.map((image) => image.url),
        );
        return redirect("/admin/produits?deleted=1", { headers: auth.headers });
      } catch (error) {
        console.error("Admin product deletion failed", error);
        return failure(friendlyAdminError(error));
      }
    }

    if (intent === "archive" && form.get("confirm") !== "on") {
      return failure("Cochez la case de confirmation avant d'archiver ce produit.");
    }

    try {
      await adminRpc<AdminProduct>(auth, "admin_set_product_status", {
        p_product_id: productId,
        p_status: intent === "archive" ? "archived" : "approved",
        p_reason: intent === "archive" ? "Archivage depuis le back-office" : "Dépublication depuis le back-office",
      });
      return redirect(
        `/admin/produits/${productId}?${intent === "archive" ? "archived" : "unpublished"}=1`,
        { headers: auth.headers },
      );
    } catch (error) {
      console.error("Admin product status action failed", error);
      return failure(friendlyAdminError(error));
    }
  }

  if (intent !== "save" && intent !== "publish") {
    return failure("Action inconnue.");
  }

  let parsed;
  try {
    parsed = parseProductEditorForm(form);
  } catch (error) {
    if (error instanceof ProductFormError) return failure(error.message);
    console.error("Admin product edit form parse failed", error);
    return failure("Le formulaire est invalide.");
  }

  let uploaded: UploadedProductImage[] = [];
  try {
    const current = await loadAdminProduct(auth, productId);
    const currentById = new Map(current.images.map((image) => [image.id, image]));
    const retainedIds = new Set(
      parsed.imageLayout
        .filter((entry): entry is { kind: "existing"; id: string } => entry.kind === "existing")
        .map((entry) => entry.id),
    );
    for (const imageId of retainedIds) {
      if (!currentById.has(imageId)) {
        throw new ProductFormError("Une des images existantes n'appartient pas à ce produit.");
      }
    }
    const removedImages = current.images.filter((image) => !retainedIds.has(image.id));

    uploaded = await uploadProductImages(auth, parsed.files);
    const finalImages = parsed.imageLayout.map((entry) => {
      if (entry.kind === "existing") {
        const existing = currentById.get(entry.id);
        if (!existing) throw new ProductFormError("Une des images existantes est introuvable.");
        return { id: existing.id, url: existing.url };
      }
      const newImage = uploaded[entry.index];
      if (!newImage) throw new ProductFormError("Une nouvelle image est introuvable.");
      return { url: newImage.path };
    });

    await adminRpc<AdminProduct>(auth, "admin_save_product", {
      p_id: productId,
      p_name: parsed.name,
      p_slug: parsed.slug,
      p_description: parsed.description,
      p_short_description: parsed.shortDescription,
      p_category_id: parsed.categoryId,
      p_product_type: parsed.productType,
      p_origin: parsed.origin,
      p_base_price_mga: parsed.basePriceMga,
      p_discount_percent: parsed.discountPercent,
      p_stock_quantity: parsed.stockQuantity,
      p_status: parsed.intent === "publish" ? "published" : null,
      p_images: finalImages,
      p_cover_index: parsed.coverIndex,
      p_variants: parsed.variants.map((variant) => ({
        name: variant.name,
        sku: variant.sku,
        stock_quantity: variant.stockQuantity,
      })),
    });

    await deleteProductImages(
      auth,
      removedImages.map((image) => image.url),
    );

    return redirect(
      `/admin/produits/${productId}?${parsed.intent === "publish" ? "published" : "saved"}=1`,
      { headers: auth.headers },
    );
  } catch (error) {
    await deleteProductImages(
      auth,
      uploaded.map((image) => image.path),
    );
    console.error("Admin product edit failed", error);
    return failure(error instanceof ProductFormError ? error.message : friendlyAdminError(error));
  }
}

export default function AdminProductEditPage() {
  const { detail, categories, flash, error } = useLoaderData<typeof loader>();
  if (error || !detail) {
    return (
      <>
        <PageHeader
          eyebrow="Catalogue"
          title="Produit introuvable"
          description="La fiche demandée n'a pas pu être chargée."
        />
        <AdminError>{error ?? "Le produit n'a pas pu être chargé."}</AdminError>
        <Link className="admin-button admin-button-light" to="/admin/produits">
          Retour aux produits
        </Link>
      </>
    );
  }

  return (
    <>
      <ProductEditor
        mode="edit"
        product={detail.product}
        images={detail.images}
        variants={detail.variants}
        categories={categories}
        flash={flash}
      />

      <section className="admin-card admin-demo-flags">
        <div className="admin-card-heading">
          <div>
            <p className="admin-eyebrow">Catalogue</p>
            <h2>Options d&apos;affichage</h2>
          </div>
        </div>
        <Form className="admin-stack-form" method="post">
          <input type="hidden" name="intent" value="flags" />
          <label className="admin-check-row">
            <input type="checkbox" name="is_demo" defaultChecked={detail.product.is_demo} />
            Produit de démonstration (fictif)
          </label>
          <label className="admin-check-row">
            <input type="checkbox" name="is_featured" defaultChecked={detail.product.is_featured} />
            Mettre en avant sur la page d&apos;accueil
          </label>
          <p className="admin-form-note">
            Décochez « Produit de démonstration » lorsqu&apos;une fiche fictive est remplacée
            par un produit réel. Les produits de démonstration peuvent être supprimés en masse
            depuis la liste des produits.
          </p>
          <button className="admin-button admin-button-primary" type="submit">
            Enregistrer les options
          </button>
        </Form>
      </section>
    </>
  );
}
