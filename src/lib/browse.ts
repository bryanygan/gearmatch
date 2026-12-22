import type { AnyProduct } from "@/types/products";

export type PriceFilter = "any" | "budget" | "mid-range" | "premium";
export type SortOption = "best" | "price-asc" | "price-desc" | "name";

/** Upper price limits of the "budget" and "mid-range" filters */
const PRICE_LIMITS = {
  mouse: [50, 120],
  audio: [75, 200],
  keyboard: [100, 200],
  monitor: [300, 700],
} as const;

/** Products without a known price are stored as [0, 0] */
const hasPrice = (product: AnyProduct) => product.price_range_usd[1] > 0;

export function priceInRange(product: AnyProduct, priceFilter: PriceFilter): boolean {
  if (priceFilter === "any") return true;
  if (!hasPrice(product)) return false;
  const avg = (product.price_range_usd[0] + product.price_range_usd[1]) / 2;
  const [budgetMax, midMax] = PRICE_LIMITS[product.category];
  if (priceFilter === "budget") return avg <= budgetMax;
  if (priceFilter === "mid-range") return avg > budgetMax && avg <= midMax;
  return avg > midMax;
}

export function sortProducts<T extends AnyProduct>(products: T[], sort: SortOption): T[] {
  const sorted = [...products];
  const unknownLast = (a: T, b: T) => Number(hasPrice(b)) - Number(hasPrice(a));
  if (sort === "price-asc") {
    return sorted.sort((a, b) => unknownLast(a, b) || a.price_range_usd[0] - b.price_range_usd[0]);
  }
  if (sort === "price-desc") {
    return sorted.sort((a, b) => unknownLast(a, b) || b.price_range_usd[1] - a.price_range_usd[1]);
  }
  if (sort === "name") {
    return sorted.sort((a, b) => a.name.localeCompare(b.name));
  }
  // Best match: current products first, then those with the most reliable data
  const confidence = { high: 2, medium: 1, low: 0 };
  const rank = (p: T) =>
    (p.recommendation_tags.includes("discontinued") ? 0 : 3) + confidence[p.data_quality.data_confidence];
  return sorted.sort((a, b) => rank(b) - rank(a));
}
