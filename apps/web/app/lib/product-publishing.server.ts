import type { AdminProductDetail } from "./admin-types";
import type { AdminContext } from "./admin.server";
import { adminRpc } from "./admin.server";
import {
  isProductImageStoragePath,
  MAX_PRODUCT_IMAGE_BYTES,
  MAX_PRODUCT_IMAGE_TOTAL_BYTES,
  MAX_PRODUCT_IMAGES,
  PRODUCT_IMAGE_BUCKET,
  PRODUCT_IMAGE_EXTENSIONS,
} from "./product-images";

export type ProductEditorIntent = "draft" | "publish" | "save";

export type ProductVariantDraftInput = {
  name: string;
  sku: string | null;
  stockQuantity: number;
};

export type ProductImageLayoutEntry =
  | { kind: "existing"; id: string }
  | { kind: "new"; index: number };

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
  imageLayout: ProductImageLayoutEntry[];
  coverIndex: number;
  files: File[];
};

export type UploadedProductImage = {
  path: string;
};

export const MAX_PRODUCT_VARIANTS = 30;

export class ProductFormError extends Error {}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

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

function parseImageLayout(
  raw: string,
  files: File[],
): { layout: ProductImageLayoutEntry[]; coverIndex: number } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw || "{}");
  } catch {
    throw new ProductFormError("L'organisation des images est invalide.");
  }
  if (!parsed || typeof parsed !== "object") {
    throw new ProductFormError("L'organisation des images est invalide.");
  }
  const candidate = parsed as { images?: unknown; cover_index?: unknown };
  if (!Array.isArray(candidate.images)) {
    throw new ProductFormError("L'organisation des images est invalide.");
  }
  if (candidate.images.length > MAX_PRODUCT_IMAGES) {
    throw new ProductFormError(`Un produit peut contenir au maximum ${MAX_PRODUCT_IMAGES} photos.`);
  }

  const layout: ProductImageLayoutEntry[] = [];
  const existingIds = new Set<string>();
  const newIndexes = new Set<number>();
  for (const entry of candidate.images) {
    if (!entry || typeof entry !== "object") {
      throw new ProductFormError("L'organisation des images est invalide.");
    }
    const value = entry as { kind?: unknown; id?: unknown; index?: unknown };
    if (value.kind === "existing") {
      if (typeof value.id !== "string" || !UUID_PATTERN.test(value.id) || existingIds.has(value.id)) {
        throw new ProductFormError("Une image existante est invalide.");
      }
      existingIds.add(value.id);
      layout.push({ kind: "existing", id: value.id });
      continue;
    }
    if (value.kind === "new") {
      if (
        typeof value.index !== "number"
        || !Number.isInteger(value.index)
        || value.index < 0
        || value.index >= files.length
        || newIndexes.has(value.index)
      ) {
        throw new ProductFormError("Une nouvelle image est invalide.");
      }
      newIndexes.add(value.index);
      layout.push({ kind: "new", index: value.index });
      continue;
    }
    throw new ProductFormError("L'organisation des images est invalide.");
  }

  if (newIndexes.size !== files.length) {
    throw new ProductFormError("Une des photos sélectionnées n'a pas été associée au produit.");
  }

  const rawCover = candidate.cover_index;
  const coverIndex = typeof rawCover === "number" ? rawCover : 0;
  if (layout.length === 0) {
    return { layout, coverIndex: 0 };
  }
  if (!Number.isInteger(coverIndex) || coverIndex < 0 || coverIndex >= layout.length) {
    throw new ProductFormError("L'image principale est invalide.");
  }
  return { layout, coverIndex };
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

  const files = extractImageFiles(form);
  if (files.length > MAX_PRODUCT_IMAGES) {
    throw new ProductFormError(`Vous pouvez ajouter au maximum ${MAX_PRODUCT_IMAGES} photos à la fois.`);
  }
  for (const file of files) {
    if (!PRODUCT_IMAGE_EXTENSIONS[file.type]) {
      throw new ProductFormError("Les photos doivent être au format JPEG, PNG, WebP ou AVIF.");
    }
    if (file.size > MAX_PRODUCT_IMAGE_BYTES) {
      throw new ProductFormError("Chaque photo doit peser moins de 5 Mo.");
    }
  }
  if (files.reduce((total, file) => total + file.size, 0) > MAX_PRODUCT_IMAGE_TOTAL_BYTES) {
    throw new ProductFormError("La taille totale des photos envoyées ne doit pas dépasser 20 Mo.");
  }
  const { layout, coverIndex } = parseImageLayout(readText(form, "image_layout"), files);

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
    imageLayout: layout,
    coverIndex,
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

export async function deleteProductImages(
  ctx: AdminContext,
  paths: string[],
): Promise<void> {
  await Promise.all(
    paths
      .filter((objectPath) => isProductImageStoragePath(objectPath))
      .map(async (objectPath) => {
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
      const extension = PRODUCT_IMAGE_EXTENSIONS[file.type];
      if (!extension) {
        throw new ProductFormError("Les photos doivent être au format JPEG, PNG, WebP ou AVIF.");
      }
      if (file.size > MAX_PRODUCT_IMAGE_BYTES) {
        throw new ProductFormError("Chaque photo doit peser moins de 5 Mo.");
      }

      const objectPath = `products/${crypto.randomUUID()}.${extension}`;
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
      uploaded.push({ path: objectPath });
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
