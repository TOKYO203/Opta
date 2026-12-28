import type { AdminProductDetail } from "./admin-types";
import type { AdminContext } from "./admin.server";
import { adminRpc } from "./admin.server";

export type ProductEditorIntent = "draft" | "publish" | "save";

export type ProductVariantDraftInput = {
  name: string;
  sku: string | null;
  stockQuantity: number;
};

export type ParsedProductEditorForm = {
  intent: ProductEditorIntent;
  name: string;
  slug: string;
  description: string;
  shortDescription: string | null;
  categoryId: string;
  productType: "individual" | "kit";
  origin: string;
  basePriceMga: number;
  discountPercent: number;
  stockQuantity: number;
  variants: ProductVariantDraftInput[];
  removedImageIds: string[];
  files: File[];
};

export type UploadedProductImage = {
  url: string;
  path: string;
};

export const PRODUCT_IMAGE_BUCKET = "product-images";
export const MAX_PRODUCT_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_PRODUCT_IMAGE_TOTAL_BYTES = 20 * 1024 * 1024;
export const MAX_PRODUCT_IMAGES = 10;
export const MAX_PRODUCT_VARIANTS = 30;

const IMAGE_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
};

export class ProductFormError extends Error {}

function readText(form: FormData, key: string): string {
  return String(form.get(key) ?? "").trim();
}

function parseWholeNumber(
  raw: string,
  label: string,
  options: { min: number; max: number; allowEmpty?: boolean; emptyValue?: number },
): number {
  if (raw === "" && options.allowEmpty) return options.emptyValue ?? 0;
  if (!/^\d+$/.test(raw)) throw new ProductFormError(`${label} doit être un nombre entier.`);
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value < options.min || value > options.max) {
    throw new ProductFormError(`${label} est hors de la plage autorisée.`);
  }
  return value;
}

function parseJsonArray(raw: string, label: string): unknown[] {
  if (!raw) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new ProductFormError(`${label} est invalide.`);
  }
  if (!Array.isArray(parsed)) throw new ProductFormError(`${label} est invalide.`);
  return parsed;
}

function parseVariants(raw: string): ProductVariantDraftInput[] {
  const parsed = parseJsonArray(raw, "La liste des variantes");
  if (parsed.length > MAX_PRODUCT_VARIANTS) {
    throw new ProductFormError(`Un produit peut avoir au maximum ${MAX_PRODUCT_VARIANTS} variantes.`);
  }

  return parsed.map((entry, index) => {
    if (!entry || typeof entry !== "object") {
      throw new ProductFormError(`La variante ${index + 1} est invalide.`);
    }
    const value = entry as Record<string, unknown>;
    const name = typeof value.name === "string" ? value.name.trim() : "";
    if (name.length < 1 || name.length > 120) {
      throw new ProductFormError(`Le nom de la variante ${index + 1} est requis (120 caractères maximum).`);
    }
    const sku = typeof value.sku === "string" ? value.sku.trim() : "";
    if (sku.length > 80) {
      throw new ProductFormError(`La référence de la variante ${index + 1} est trop longue.`);
    }
    const stock = value.stock_quantity;
    const stockNumber = typeof stock === "number" ? stock : Number(stock);
    if (!Number.isSafeInteger(stockNumber) || stockNumber < 0 || stockNumber > 999999) {
      throw new ProductFormError(`Le stock de la variante ${index + 1} est invalide.`);
    }
    return {
      name,
      sku: sku || null,
      stockQuantity: stockNumber,
    };
  });
}

function extractImageFiles(form: FormData): File[] {
  return form
    .getAll("images")
    .filter((entry): entry is File => entry instanceof File && entry.size > 0);
}

export function parseProductEditorForm(form: FormData): ParsedProductEditorForm {
  const rawIntent = readText(form, "intent");
  if (rawIntent !== "draft" && rawIntent !== "publish" && rawIntent !== "save") {
    throw new ProductFormError("Action d'enregistrement inconnue.");
  }

  const name = readText(form, "name");
  if (name.length < 2 || name.length > 200) {
    throw new ProductFormError("Le titre doit contenir entre 2 et 200 caractères.");
  }

  const description = readText(form, "description");
  if (description.length < 3) {
    throw new ProductFormError("La description est requise.");
  }
  if (description.length > 10000) {
    throw new ProductFormError("La description est limitée à 10 000 caractères.");
  }

  const shortDescription = readText(form, "short_description");
  if (shortDescription.length > 200) {
    throw new ProductFormError("L'accroche courte est limitée à 200 caractères.");
  }

  const slug = readText(form, "slug").toLowerCase();
  if (slug && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) {
    throw new ProductFormError("Le slug ne peut contenir que des lettres minuscules, chiffres et tirets.");
  }
  if (slug.length > 120) {
    throw new ProductFormError("Le slug est limité à 120 caractères.");
  }

  const categoryId = readText(form, "category_id");
  if (!categoryId) throw new ProductFormError("Choisissez une catégorie.");

  const productType = readText(form, "product_type");
  if (productType !== "individual" && productType !== "kit") {
    throw new ProductFormError("Le type de produit est invalide.");
  }

  const origin = readText(form, "origin");
  if (!["made_in_madagascar", "transformed_in_madagascar", "imported", "to_confirm"].includes(origin)) {
    throw new ProductFormError("L'origine du produit est invalide.");
  }

  const basePriceMga = parseWholeNumber(readText(form, "base_price_mga"), "Le prix", {
    min: 0,
    max: 9000000000000,
  });
  const discountPercent = parseWholeNumber(readText(form, "discount_percent"), "La réduction", {
    min: 0,
    max: 90,
    allowEmpty: true,
    emptyValue: 0,
  });
  const stockQuantity = parseWholeNumber(readText(form, "stock_quantity"), "Le stock", {
    min: 0,
    max: 999999,
    allowEmpty: true,
    emptyValue: 0,
  });

  const variants = parseVariants(readText(form, "variants"));
  const removedImageIdsRaw = parseJsonArray(readText(form, "removed_image_ids"), "Les images à retirer");
  if (removedImageIdsRaw.some((value) => typeof value !== "string")) {
    throw new ProductFormError("La liste des images à retirer est invalide.");
  }

  const files = extractImageFiles(form);
  if (files.length > MAX_PRODUCT_IMAGES) {
    throw new ProductFormError(`Vous pouvez ajouter au maximum ${MAX_PRODUCT_IMAGES} photos à la fois.`);
  }
  for (const file of files) {
    if (!IMAGE_EXTENSIONS[file.type]) {
      throw new ProductFormError("Les photos doivent être au format JPEG, PNG, WebP ou AVIF.");
    }
    if (file.size > MAX_PRODUCT_IMAGE_BYTES) {
      throw new ProductFormError("Chaque photo doit peser moins de 5 Mo.");
    }
  }
  if (files.reduce((total, file) => total + file.size, 0) > MAX_PRODUCT_IMAGE_TOTAL_BYTES) {
    throw new ProductFormError("La taille totale des photos envoyées ne doit pas dépasser 20 Mo.");
  }

  return {
    intent: rawIntent,
    name,
    slug,
    description,
    shortDescription: shortDescription || null,
    categoryId,
    productType,
    origin,
    basePriceMga,
    discountPercent,
    stockQuantity,
    variants,
    removedImageIds: removedImageIdsRaw as string[],
    files,
  };
}

export async function loadAdminProduct(
  ctx: AdminContext,
  productId: string,
): Promise<AdminProductDetail> {
  return adminRpc<AdminProductDetail>(ctx, "admin_get_product", {
    p_product_id: productId,
  });
}

function safeFileStem(file: File): string {
  const extension = IMAGE_EXTENSIONS[file.type] ?? "jpg";
  const withoutExtension = file.name.replace(/\.[^.]+$/, "");
  const stem = withoutExtension
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return `${stem || "photo"}.${extension}`;
}

export async function deleteProductImages(
  ctx: AdminContext,
  paths: string[],
): Promise<void> {
  await Promise.all(
    paths.map(async (objectPath) => {
      try {
        await fetch(
          `${ctx.config.url}/storage/v1/object/${PRODUCT_IMAGE_BUCKET}/${objectPath}`,
          {
            method: "DELETE",
            headers: {
              apikey: ctx.config.anonKey,
              Authorization: `Bearer ${ctx.accessToken}`,
            },
          },
        );
      } catch {
        // A failed cleanup must not hide the original save error.
      }
    }),
  );
}

export async function uploadProductImages(
  ctx: AdminContext,
  files: File[],
): Promise<UploadedProductImage[]> {
  if (files.length > MAX_PRODUCT_IMAGES) {
    throw new ProductFormError(`Vous pouvez ajouter au maximum ${MAX_PRODUCT_IMAGES} photos à la fois.`);
  }
  if (files.reduce((total, file) => total + file.size, 0) > MAX_PRODUCT_IMAGE_TOTAL_BYTES) {
    throw new ProductFormError("La taille totale des photos envoyées ne doit pas dépasser 20 Mo.");
  }

  const uploaded: UploadedProductImage[] = [];
  try {
    for (const file of files) {
      if (!IMAGE_EXTENSIONS[file.type]) {
        throw new ProductFormError("Les photos doivent être au format JPEG, PNG, WebP ou AVIF.");
      }
      if (file.size > MAX_PRODUCT_IMAGE_BYTES) {
        throw new ProductFormError("Chaque photo doit peser moins de 5 Mo.");
      }

      const objectPath = `products/${crypto.randomUUID()}/${crypto.randomUUID().slice(0, 8)}-${safeFileStem(file)}`;
      const response = await fetch(
        `${ctx.config.url}/storage/v1/object/${PRODUCT_IMAGE_BUCKET}/${objectPath}`,
        {
          method: "POST",
          headers: {
            apikey: ctx.config.anonKey,
            Authorization: `Bearer ${ctx.accessToken}`,
            "Content-Type": file.type,
            "Cache-Control": "31536000",
            "x-upsert": "false",
          },
          body: await file.arrayBuffer(),
        },
      );
      if (!response.ok) {
        const detail = await response.text().catch(() => "");
        console.error("Product image upload failed", response.status, detail.slice(0, 300));
        throw new Error("Une photo n'a pas pu être envoyée. Vérifiez le stockage puis réessayez.");
      }
      uploaded.push({
        path: objectPath,
        url: `${ctx.config.url}/storage/v1/object/public/${PRODUCT_IMAGE_BUCKET}/${objectPath}`,
      });
    }
    return uploaded;
  } catch (error) {
    await deleteProductImages(
      ctx,
      uploaded.map((image) => image.path),
    );
    throw error;
  }
}
