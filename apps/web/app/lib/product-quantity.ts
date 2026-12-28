export type ProductQuantityResult = {
  quantity: number;
  error: string | null;
};

export function parseProductQuantity(raw: string, max: number): ProductQuantityResult {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) {
    return { quantity: 1, error: "La quantité doit être un nombre entier." };
  }
  const value = Number(trimmed);
  if (!Number.isSafeInteger(value) || value < 1) {
    return { quantity: 1, error: "La quantité doit être au moins 1." };
  }
  if (max < 1) {
    return { quantity: 1, error: "Ce produit n'est pas disponible." };
  }
  if (value > max) {
    const plural = max > 1 ? "s" : "";
    return {
      quantity: max,
      error: `Stock insuffisant : ${max} unité${plural} disponible${plural}.`,
    };
  }
  return { quantity: value, error: null };
}

export function isProductQuantityValid(quantity: number, max: number): boolean {
  return Number.isInteger(quantity) && quantity >= 1 && quantity <= max;
}
