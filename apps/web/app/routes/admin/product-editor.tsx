import { useEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import { Form, Link, useActionData, useNavigation } from "react-router";
import type {
  AdminCategory,
  AdminProduct,
  AdminProductImage,
  AdminProductVariant,
} from "../../lib/admin-types";
import {
  ORIGIN_LABELS,
  PRODUCT_STATUS_LABELS,
} from "../../lib/admin-types";
import {
  MAX_PRODUCT_IMAGE_BYTES,
  MAX_PRODUCT_IMAGE_TOTAL_BYTES,
  MAX_PRODUCT_IMAGES,
  PRODUCT_IMAGE_ACCEPT,
  PRODUCT_IMAGE_EXTENSIONS,
} from "../../lib/product-images";
import {
  ActionFeedback,
  formatMga,
  PageHeader,
  StatusBadge,
} from "./shared";

type VariantDraft = {
  name: string;
  sku: string;
  stock: string;
};

type ImageDraft = {
  key: string;
  previewUrl: string;
} & (
  | { kind: "existing"; id: string }
  | { kind: "new"; file: File }
);

type ProductEditorProps = {
  mode: "create" | "edit";
  product: AdminProduct | null;
  images: AdminProductImage[];
  variants: AdminProductVariant[];
  categories: AdminCategory[];
  flash?: string | null;
};

export function ProductEditor({
  mode,
  product,
  images,
  variants,
  categories,
  flash,
}: ProductEditorProps) {
  const actionData = useActionData<{ error?: string }>();
  const navigation = useNavigation();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState(product?.name ?? "");
  const [slug, setSlug] = useState(product?.slug ?? "");
  const [description, setDescription] = useState(product?.description ?? "");
  const [shortDescription, setShortDescription] = useState(product?.short_description ?? "");
  const [categoryId, setCategoryId] = useState(product?.category_id ?? categories[0]?.id ?? "");
  const [productType, setProductType] = useState(product?.product_type === "kit" ? "kit" : "individual");
  const [origin, setOrigin] = useState(product?.origin ?? "to_confirm");
  const [basePrice, setBasePrice] = useState(
    product ? String(product.compare_at_price_mga ?? product.price_mga ?? "") : "",
  );
  const [discountPercent, setDiscountPercent] = useState(
    String(product?.discount_percent ?? 0),
  );
  const [stock, setStock] = useState(String(product?.stock_quantity ?? 0));
  const [variantDrafts, setVariantDrafts] = useState<VariantDraft[]>(
    variants.map((variant) => ({
      name: variant.name,
      sku: variant.sku ?? "",
      stock: String(variant.stock_quantity),
    })),
  );
  const [imageDrafts, setImageDrafts] = useState<ImageDraft[]>(() =>
    images.map((image) => ({
      key: `existing:${image.id}`,
      kind: "existing",
      id: image.id,
      previewUrl: image.url,
    })),
  );
  const [coverKey, setCoverKey] = useState<string | null>(() => {
    const cover = images.find((image) => image.is_cover) ?? images[0];
    return cover ? `existing:${cover.id}` : null;
  });
  const [imageError, setImageError] = useState<string | null>(null);
  const draftsRef = useRef<ImageDraft[]>(imageDrafts);
  draftsRef.current = imageDrafts;

  useEffect(() => {
    return () => {
      for (const draft of draftsRef.current) {
        if (draft.kind === "new") URL.revokeObjectURL(draft.previewUrl);
      }
    };
  }, []);

  const newFiles = useMemo(
    () => imageDrafts.flatMap((draft) => (draft.kind === "new" ? [draft.file] : [])),
    [imageDrafts],
  );

  useEffect(() => {
    const input = fileInputRef.current;
    if (!input || typeof DataTransfer === "undefined") return;
    const transfer = new DataTransfer();
    for (const file of newFiles) transfer.items.add(file);
    input.files = transfer.files;
  }, [newFiles]);

  useEffect(() => {
    if (imageDrafts.length === 0) {
      if (coverKey !== null) setCoverKey(null);
      return;
    }
    if (!coverKey || !imageDrafts.some((draft) => draft.key === coverKey)) {
      setCoverKey(imageDrafts[0].key);
    }
  }, [imageDrafts, coverKey]);

  const previewImages = imageDrafts.map((draft) => draft.previewUrl);
  const coverImage =
    imageDrafts.find((draft) => draft.key === coverKey)?.previewUrl
    ?? previewImages[0]
    ?? null;
  const variantStockTotal = variantDrafts.reduce(
    (total, variant) => total + (Number(variant.stock) || 0),
    0,
  );
  const hasVariants = variantDrafts.length > 0;
  const previewStock = hasVariants ? variantStockTotal : Number(stock) || 0;
  const basePriceNumber = Number(basePrice) || 0;
  const discountNumber = Math.min(90, Math.max(0, Number(discountPercent) || 0));
  const salePrice = Math.round((basePriceNumber * (100 - discountNumber)) / 100);
  const hasDiscount = basePriceNumber > 0 && discountNumber > 0;
  const categoryName =
    categories.find((category) => category.id === categoryId)?.name ?? "Catégorie";
  const previewStatus = product?.status ?? "draft";
  const isSubmitting = navigation.state !== "idle";

  const variantsJson = useMemo(
    () =>
      JSON.stringify(
        variantDrafts.map((variant) => ({
          name: variant.name.trim(),
          sku: variant.sku.trim() || null,
          stock_quantity: Number(variant.stock) || 0,
        })),
      ),
    [variantDrafts],
  );

  const imageLayoutJson = useMemo(() => {
    const newIndexes = new Map<string, number>();
    let index = 0;
    for (const draft of imageDrafts) {
      if (draft.kind === "new") newIndexes.set(draft.key, index++);
    }
    const coverIndex = imageDrafts.findIndex((draft) => draft.key === coverKey);
    return JSON.stringify({
      images: imageDrafts.map((draft) =>
        draft.kind === "existing"
          ? { kind: "existing", id: draft.id }
          : { kind: "new", index: newIndexes.get(draft.key) },
      ),
      cover_index: coverIndex >= 0 ? coverIndex : 0,
    });
  }, [imageDrafts, coverKey]);

  function handleNewFiles(changeEvent: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(changeEvent.currentTarget.files ?? []);
    changeEvent.currentTarget.value = "";
    setImageError(null);
    if (files.length === 0) return;

    if (imageDrafts.length + files.length > MAX_PRODUCT_IMAGES) {
      setImageError(`Un produit peut contenir au maximum ${MAX_PRODUCT_IMAGES} photos.`);
      return;
    }

    let totalBytes = imageDrafts.reduce(
      (total, draft) => total + (draft.kind === "new" ? draft.file.size : 0),
      0,
    );
    for (const file of files) {
      if (!PRODUCT_IMAGE_EXTENSIONS[file.type]) {
        setImageError("Les photos doivent être au format JPEG, PNG, WebP ou AVIF.");
        return;
      }
      if (file.size > MAX_PRODUCT_IMAGE_BYTES) {
        setImageError("Chaque photo doit peser moins de 5 Mo.");
        return;
      }
      totalBytes += file.size;
    }
    if (totalBytes > MAX_PRODUCT_IMAGE_TOTAL_BYTES) {
      setImageError("La taille totale des photos envoyées ne doit pas dépasser 20 Mo.");
      return;
    }

    const additions: ImageDraft[] = files.map((file) => ({
      key: `new:${crypto.randomUUID()}`,
      kind: "new",
      file,
      previewUrl: URL.createObjectURL(file),
    }));
    setImageDrafts((current) => [...current, ...additions]);
  }

  function removeImage(key: string) {
    setImageError(null);
    const target = imageDrafts.find((draft) => draft.key === key);
    if (target?.kind === "new") URL.revokeObjectURL(target.previewUrl);
    setImageDrafts((current) => current.filter((draft) => draft.key !== key));
    if (coverKey === key) setCoverKey(null);
  }

  function moveImage(key: string, direction: -1 | 1) {
    setImageDrafts((current) => {
      const index = current.findIndex((draft) => draft.key === key);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= current.length) return current;
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  function updateVariant(index: number, field: keyof VariantDraft, value: string) {
    setVariantDrafts((current) =>
      current.map((variant, variantIndex) =>
        variantIndex === index ? { ...variant, [field]: value } : variant,
      ),
    );
  }

  function addVariant() {
    setVariantDrafts((current) => [...current, { name: "", sku: "", stock: "0" }]);
  }

  function removeVariant(index: number) {
    setVariantDrafts((current) => current.filter((_, variantIndex) => variantIndex !== index));
  }

  return (
    <>
      <PageHeader
        eyebrow="Catalogue"
        title={mode === "create" ? "Publier un produit" : "Modifier le produit"}
        description="Rédigez la fiche, ajoutez des photos et des variantes, puis prévisualisez le résultat avant de publier."
        actions={
          <Link className="admin-button admin-button-light" to="/admin/produits">
            Retour aux produits
          </Link>
        }
      />

      {flash ? (
        <p className="admin-alert admin-alert-success" role="status">
          {flash}
        </p>
      ) : null}
      <ActionFeedback data={actionData} />

      <Form method="post" encType="multipart/form-data" className="admin-product-form">
        <input type="hidden" name="variants" value={variantsJson} />
        <input type="hidden" name="image_layout" value={imageLayoutJson} />

        <div className="admin-editor-grid">
          <div className="admin-editor-main">
            <section className="admin-card admin-editor-card">
              <div className="admin-card-heading">
                <div>
                  <p className="admin-eyebrow">Photos</p>
                  <h2>Montrez le produit</h2>
                </div>
                <span className="admin-cell-note">
                  {imageDrafts.length}/{MAX_PRODUCT_IMAGES} photo{imageDrafts.length > 1 ? "s" : ""}
                </span>
              </div>

              <p className="admin-form-note">
                La photo marquée « Principale » sert de couverture. Utilisez ★ pour la définir et les flèches pour réorganiser la galerie.
              </p>
              {imageError ? (
                <p className="admin-alert admin-alert-error" role="alert">
                  {imageError}
                </p>
              ) : null}

              {imageDrafts.length > 0 ? (
                <div className="admin-image-list" aria-label="Photos du produit">
                  {imageDrafts.map((draft, index) => {
                    const isCover = draft.key === coverKey;
                    return (
                      <div
                        className={`admin-image-item${isCover ? " admin-image-item-cover" : ""}`}
                        key={draft.key}
                      >
                        <div className="admin-image-frame">
                          <img src={draft.previewUrl} alt="" />
                          <span className="admin-image-order">#{index + 1}</span>
                          {isCover ? (
                            <span className="admin-image-cover-badge">Principale</span>
                          ) : null}
                          {draft.kind === "new" ? (
                            <span className="admin-image-new-badge">Nouvelle</span>
                          ) : null}
                        </div>
                        <div className="admin-image-actions">
                          <button
                            className="admin-image-action"
                            type="button"
                            onClick={() => setCoverKey(draft.key)}
                            disabled={isCover}
                            aria-label={isCover ? "Image principale actuelle" : "Définir comme image principale"}
                            title="Définir comme image principale"
                          >
                            ★
                          </button>
                          <button
                            className="admin-image-action"
                            type="button"
                            onClick={() => moveImage(draft.key, -1)}
                            disabled={index === 0}
                            aria-label="Monter la photo"
                            title="Monter"
                          >
                            ↑
                          </button>
                          <button
                            className="admin-image-action"
                            type="button"
                            onClick={() => moveImage(draft.key, 1)}
                            disabled={index === imageDrafts.length - 1}
                            aria-label="Descendre la photo"
                            title="Descendre"
                          >
                            ↓
                          </button>
                          <button
                            className="admin-image-remove"
                            type="button"
                            onClick={() => removeImage(draft.key)}
                            aria-label="Retirer cette photo"
                            title="Retirer"
                          >
                            ✕
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="admin-inline-empty">
                  Aucune photo. Ajoutez au moins une image pour illustrer le produit.
                </p>
              )}

              <label className="admin-upload-field">
                <span>Ajouter des photos</span>
                <input
                  ref={fileInputRef}
                  type="file"
                  name="images"
                  accept={PRODUCT_IMAGE_ACCEPT}
                  multiple
                  onChange={handleNewFiles}
                />
                <small className="admin-form-note">
                  JPEG, PNG, WebP ou AVIF · 5 Mo maximum par photo · 20 Mo maximum par envoi · La première photo ajoutée est proposée comme principale.
                </small>
              </label>
            </section>

            <section className="admin-card admin-editor-card">
              <div className="admin-card-heading">
                <div>
                  <p className="admin-eyebrow">Informations</p>
                  <h2>Le contenu de la fiche</h2>
                </div>
              </div>
              <div className="admin-form-grid">
                <label className="admin-field admin-field-full">
                  <span>Titre du produit *</span>
                  <input
                    name="name"
                    type="text"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="Ex. Kit scolaire complet pour CM2"
                    required
                    minLength={2}
                    maxLength={200}
                  />
                </label>
                <label className="admin-field admin-field-full">
                  <span>Accroche courte</span>
                  <input
                    name="short_description"
                    type="text"
                    value={shortDescription}
                    onChange={(event) => setShortDescription(event.target.value)}
                    placeholder="Une phrase pour la carte du catalogue (optionnel)"
                    maxLength={200}
                  />
                </label>
                <label className="admin-field admin-field-full">
                  <span>Description *</span>
                  <textarea
                    name="description"
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                    placeholder="Décrivez le produit, son usage et ce qui le rend utile."
                    rows={7}
                    required
                    minLength={3}
                    maxLength={10000}
                  />
                </label>
              </div>
            </section>

            <section className="admin-card admin-editor-card">
              <div className="admin-card-heading">
                <div>
                  <p className="admin-eyebrow">Vente</p>
                  <h2>Prix, catégorie et stock</h2>
                </div>
              </div>
              <div className="admin-form-grid">
                <label className="admin-field">
                  <span>Prix normal (MGA) *</span>
                  <input
                    name="base_price_mga"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={9000000000000}
                    step={1}
                    value={basePrice}
                    onChange={(event) => setBasePrice(event.target.value)}
                    required
                  />
                </label>
                <label className="admin-field">
                  <span>Réduction (%)</span>
                  <input
                    name="discount_percent"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={90}
                    step={1}
                    value={discountPercent}
                    onChange={(event) => setDiscountPercent(event.target.value)}
                  />
                </label>
                {hasDiscount ? (
                  <p className="admin-form-note admin-field-full">
                    Prix affiché après réduction : <strong>{formatMga(salePrice)}</strong> au lieu de {formatMga(basePriceNumber)}.
                  </p>
                ) : null}
                <label className="admin-field">
                  <span>Catégorie *</span>
                  <select
                    name="category_id"
                    value={categoryId}
                    onChange={(event) => setCategoryId(event.target.value)}
                    required
                  >
                    {categories.length === 0 ? <option value="">Aucune catégorie active</option> : null}
                    {categories.map((category) => (
                      <option key={category.id} value={category.id}>{category.name}</option>
                    ))}
                  </select>
                  {categories.length === 0 ? (
                    <small className="admin-form-note">
                      Créez d'abord une catégorie dans <Link className="admin-text-link" to="/admin/categories">Catégories</Link>.
                    </small>
                  ) : null}
                </label>
                <label className="admin-field">
                  <span>Type de produit</span>
                  <select
                    name="product_type"
                    value={productType}
                    onChange={(event) => setProductType(event.target.value)}
                  >
                    <option value="individual">Article</option>
                    <option value="kit">Kit</option>
                  </select>
                </label>
                <label className="admin-field">
                  <span>Origine *</span>
                  <select
                    name="origin"
                    value={origin}
                    onChange={(event) => setOrigin(event.target.value)}
                    required
                  >
                    {Object.entries(ORIGIN_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>{label}</option>
                    ))}
                  </select>
                </label>
                <label className="admin-field">
                  <span>Stock {hasVariants ? "(calculé par les variantes)" : "*"}</span>
                  <input
                    name="stock_quantity"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={999999}
                    step={1}
                    value={hasVariants ? String(variantStockTotal) : stock}
                    onChange={(event) => setStock(event.target.value)}
                    disabled={hasVariants}
                    required
                  />
                  {hasVariants ? (
                    <small className="admin-form-note">
                      Le stock du produit est la somme des stocks des variantes.
                    </small>
                  ) : null}
                </label>
              </div>
            </section>

            <section className="admin-card admin-editor-card">
              <div className="admin-card-heading">
                <div>
                  <p className="admin-eyebrow">Déclinaisons</p>
                  <h2>Variantes</h2>
                </div>
                <button className="admin-button admin-button-light" type="button" onClick={addVariant}>
                  Ajouter une variante
                </button>
              </div>
              <p className="admin-form-note">
                Utilisez les variantes pour les tailles, les couleurs ou les compositions. Chaque variante a son propre stock.
              </p>
              {variantDrafts.length === 0 ? (
                <p className="admin-inline-empty">Aucune variante. Le stock principal du produit sera utilisé.</p>
              ) : (
                <div className="admin-variant-list">
                  {variantDrafts.map((variant, index) => (
                    <div className="admin-variant-row" key={index}>
                      <label className="admin-field">
                        <span>Nom *</span>
                        <input
                          name={`variant_name_${index}`}
                          type="text"
                          value={variant.name}
                          onChange={(event) => updateVariant(index, "name", event.target.value)}
                          placeholder="Ex. Taille M"
                          required
                          maxLength={120}
                        />
                      </label>
                      <label className="admin-field">
                        <span>Référence</span>
                        <input
                          name={`variant_sku_${index}`}
                          type="text"
                          value={variant.sku}
                          onChange={(event) => updateVariant(index, "sku", event.target.value)}
                          placeholder="Optionnel"
                          maxLength={80}
                        />
                      </label>
                      <label className="admin-field admin-field-small">
                        <span>Stock *</span>
                        <input
                          name={`variant_stock_${index}`}
                          type="number"
                          inputMode="numeric"
                          min={0}
                          max={999999}
                          step={1}
                          value={variant.stock}
                          onChange={(event) => updateVariant(index, "stock", event.target.value)}
                          required
                        />
                      </label>
                      <button
                        className="admin-text-link admin-plain-button admin-variant-remove"
                        type="button"
                        onClick={() => removeVariant(index)}
                      >
                        Retirer
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <details className="admin-card admin-editor-card admin-details">
              <summary>Options avancées</summary>
              <label className="admin-field">
                <span>Slug (adresse publique)</span>
                <input
                  name="slug"
                  type="text"
                  value={slug}
                  onChange={(event) => setSlug(event.target.value)}
                  placeholder="Généré depuis le titre s'il est laissé vide"
                  maxLength={120}
                  pattern="[a-z0-9]+(-[a-z0-9]+)*"
                />
                <small className="admin-form-note">
                  Lettres minuscules, chiffres et tirets. Le slug est généré automatiquement si vous le laissez vide.
                </small>
              </label>
            </details>

            <div className="admin-editor-actions">
              {mode === "create" ? (
                <>
                  <button
                    className="admin-button admin-button-light"
                    type="submit"
                    name="intent"
                    value="draft"
                    disabled={isSubmitting}
                  >
                    Enregistrer en brouillon
                  </button>
                  <button
                    className="admin-button admin-button-primary"
                    type="submit"
                    name="intent"
                    value="publish"
                    disabled={isSubmitting}
                  >
                    Publier immédiatement
                  </button>
                </>
              ) : (
                <>
                  <button
                    className="admin-button admin-button-primary"
                    type="submit"
                    name="intent"
                    value="save"
                    disabled={isSubmitting}
                  >
                    Enregistrer les modifications
                  </button>
                  {product?.status !== "published" ? (
                    <button
                      className="admin-button admin-button-light"
                      type="submit"
                      name="intent"
                      value="publish"
                      disabled={isSubmitting}
                    >
                      Publier
                    </button>
                  ) : null}
                </>
              )}
              <Link className="admin-text-link" to="/admin/produits">Annuler</Link>
            </div>
          </div>

          <aside className="admin-editor-side" aria-label="Aperçu en direct">
            <div className="admin-preview-heading">
              <span className="admin-eyebrow">Aperçu en direct</span>
              <StatusBadge value={previewStatus} labels={PRODUCT_STATUS_LABELS} />
            </div>
            <article className="admin-preview-card">
              <div className="admin-preview-media">
                {coverImage ? (
                  <img src={coverImage} alt="" />
                ) : (
                  <span className="product-card-placeholder">OPTA</span>
                )}
                {hasDiscount ? (
                  <span className="admin-preview-discount">-{discountNumber} %</span>
                ) : null}
              </div>
              <div className="admin-preview-body">
                <p className="admin-preview-origin">{ORIGIN_LABELS[origin] ?? origin}</p>
                <h2>{name || "Titre du produit"}</h2>
                <p className="admin-preview-description">
                  {shortDescription || description || "La description du produit apparaîtra ici."}
                </p>
                <div className="admin-preview-price">
                  {hasDiscount ? <s>{formatMga(basePriceNumber)}</s> : null}
                  <strong>{formatMga(salePrice)}</strong>
                </div>
                <div className="admin-preview-meta">
                  <span>{categoryName}</span>
                  <span>{productType === "kit" ? "Kit" : "Article"}</span>
                  <span>Stock {previewStock}</span>
                </div>
                {variantDrafts.length > 0 ? (
                  <div className="admin-preview-variants">
                    <span>Variantes</span>
                    <ul>
                      {variantDrafts.map((variant, index) => (
                        <li key={index}>
                          {variant.name.trim() || "Variante sans nom"}
                          <small> · stock {Number(variant.stock) || 0}</small>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            </article>
            {previewImages.length > 1 ? (
              <div className="admin-preview-thumbs" aria-label="Photos du produit">
                {imageDrafts.map((draft) => (
                  <img
                    key={draft.key}
                    src={draft.previewUrl}
                    alt=""
                    className={draft.key === coverKey ? "admin-preview-thumb-cover" : undefined}
                  />
                ))}
              </div>
            ) : null}
            <p className="admin-form-note">
              Cet aperçu utilise les informations saisies. La publication réelle est enregistrée par le serveur.
            </p>
          </aside>
        </div>
      </Form>

      {mode === "edit" && product ? (
        <section className="admin-card admin-publish-actions">
          <div className="admin-card-heading">
            <div>
              <p className="admin-eyebrow">Statut</p>
              <h2>Actions sur la publication</h2>
            </div>
            <StatusBadge value={product.status} labels={PRODUCT_STATUS_LABELS} />
          </div>
          <p className="admin-form-note">
            Le statut est contrôlé côté serveur. Une dépublication retire le produit du catalogue public sans l'effacer.
          </p>

          <div className="admin-publish-action-grid">
            {product.status === "published" ? (
              <Form method="post" className="admin-publish-action-card">
                <input type="hidden" name="intent" value="unpublish" />
                <input type="hidden" name="product_id" value={product.id} />
                <strong>Dépublier</strong>
                <p>Le produit reste enregistré et pourra être republié plus tard.</p>
                <button className="admin-button admin-button-light" type="submit" disabled={isSubmitting}>
                  Dépublier
                </button>
              </Form>
            ) : null}

            {product.status !== "archived" ? (
              <Form method="post" className="admin-publish-action-card">
                <input type="hidden" name="intent" value="archive" />
                <input type="hidden" name="product_id" value={product.id} />
                <strong>Archiver</strong>
                <p>Le produit quitte le catalogue et reste disponible dans l'administration.</p>
                <label className="admin-check-field">
                  <input type="checkbox" name="confirm" required />
                  <span>Je confirme vouloir archiver ce produit.</span>
                </label>
                <button className="admin-button admin-button-light" type="submit" disabled={isSubmitting}>
                  Archiver
                </button>
              </Form>
            ) : null}

            <Form method="post" className="admin-publish-action-card admin-danger-card">
              <input type="hidden" name="intent" value="delete" />
              <input type="hidden" name="product_id" value={product.id} />
              <strong>Supprimer définitivement</strong>
              <p>Le produit, ses photos et ses variantes seront supprimés. Cette action est irréversible.</p>
              <label className="admin-check-field">
                <input type="checkbox" name="confirm" required />
                <span>Je confirme vouloir supprimer définitivement ce produit.</span>
              </label>
              <button className="admin-button admin-button-danger" type="submit" disabled={isSubmitting}>
                Supprimer définitivement
              </button>
            </Form>
          </div>
        </section>
      ) : null}
    </>
  );
}
