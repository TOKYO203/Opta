import { data, redirect, useLoaderData } from "react-router";
import { cloudflareContext } from "../../lib/cloudflare-context";
import { adminRpc, adminSelect, friendlyAdminError, requireAdmin, requireAdminAction } from "../../lib/admin.server";
import type { AdminCategory, AdminProduct } from "../../lib/admin-types";
import {
  deleteProductImages,
  parseProductEditorForm,
  ProductFormError,
  uploadProductImages,
} from "../../lib/product-publishing.server";
import type { UploadedProductImage } from "../../lib/product-publishing.server";
import { AdminError } from "./shared";
import { ProductEditor } from "./product-editor";
import type { Route } from "./+types/product-new";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Publier un produit — Administration OPTA" },
    { name: "description", content: "Créer et publier un produit OPTA." },
  ];
}

async function loadActiveCategories(auth: Awaited<ReturnType<typeof requireAdmin>>) {
  if (auth instanceof Response) return [];
  return adminSelect<AdminCategory>(auth, "categories", {
    select: "id,name,slug,description,sort_order,is_active",
    is_active: "eq.true",
    order: "sort_order.asc",
  });
}

export async function loader({ context, request }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  const auth = await requireAdmin(env, request);
  if (auth instanceof Response) return auth;

  try {
    const categories = await loadActiveCategories(auth);
    return data({ categories, error: null }, { headers: auth.headers });
  } catch (error) {
    console.error("Admin product creation categories load failed", error);
    return data(
      { categories: [] as AdminCategory[], error: "Les catégories n'ont pas pu être chargées." },
      { headers: auth.headers },
    );
  }
}

export async function action({ context, request }: Route.ActionArgs) {
  const { env } = context.get(cloudflareContext);
  const auth = await requireAdminAction(env, request);
  if (auth instanceof Response) return auth;

  const form = await request.formData();
  let parsed;
  try {
    parsed = parseProductEditorForm(form);
  } catch (error) {
    if (error instanceof ProductFormError) {
      return data({ error: error.message }, { headers: auth.headers });
    }
    console.error("Admin product form parse failed", error);
    return data({ error: "Le formulaire est invalide." }, { headers: auth.headers });
  }

  if (parsed.intent === "save") {
    return data({ error: "Action d'enregistrement invalide." }, { headers: auth.headers });
  }
  if (parsed.imageLayout.some((entry) => entry.kind === "existing")) {
    return data({ error: "Une nouvelle fiche ne peut pas réutiliser une image existante." }, { headers: auth.headers });
  }

  let uploaded: UploadedProductImage[] = [];
  try {
    uploaded = await uploadProductImages(auth, parsed.files);
    const orderedImages = parsed.imageLayout.map((entry) => {
      if (entry.kind !== "new" || !uploaded[entry.index]) {
        throw new ProductFormError("L'organisation des images est invalide.");
      }
      return { url: uploaded[entry.index].path };
    });

    const product = await adminRpc<AdminProduct>(auth, "admin_save_product", {
      p_id: null,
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
      p_status: parsed.intent === "publish" ? "published" : "draft",
      p_images: orderedImages,
      p_cover_index: parsed.coverIndex,
      p_variants: parsed.variants.map((variant) => ({
        name: variant.name,
        sku: variant.sku,
        stock_quantity: variant.stockQuantity,
      })),
    });

    return redirect(
      `/admin/produits/${product.id}?${parsed.intent === "publish" ? "created=1&published=1" : "created=1"}`,
      { headers: auth.headers },
    );
  } catch (error) {
    await deleteProductImages(
      auth,
      uploaded.map((image) => image.path),
    );
    console.error("Admin product creation failed", error);
    return data(
      { error: error instanceof ProductFormError ? error.message : friendlyAdminError(error) },
      { headers: auth.headers },
    );
  }
}

export default function AdminProductNewPage() {
  const { categories, error } = useLoaderData<typeof loader>();
  return (
    <>
      {error ? <AdminError>{error}</AdminError> : null}
      <ProductEditor
        mode="create"
        product={null}
        images={[]}
        variants={[]}
        categories={categories}
      />
    </>
  );
}
